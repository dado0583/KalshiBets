<script lang="ts">
    import { onMount } from "svelte";
    import { enhance } from "$app/forms";
    import type { ActionData } from "./$types";

    // Receive server data and form action
    let { data, form } = $props();

    // Default Configuration
    const defaultConfig = {
        background_color: "#0a0e27",
        surface_color: "#1a1f3a",
        text_color: "#e0e7ff",
        primary_action_color: "#6366f1",
        secondary_action_color: "#8b5cf6",
        dashboard_title: "Kalsi Bets Trading Dashboard",
        table_title: "Trading History",
        chart_title: "Cumulative Cash Position",
        font_family: "JetBrains Mono",
        font_size: 14,
    };

    // State
    let config = $state({ ...defaultConfig });
    let trades = $state<any[]>(data.trades || []);
    let currentView = $state("main"); // 'main' | 'detail'
    let selectedSymbol = $state<string | null>(null);

    // Update title and trades from server data if available
    $effect(() => {
        if (data.portfolioName) {
            config.dashboard_title = `Dashboard: ${data.portfolioName}`;
        }
        if (data.trades) {
            trades = data.trades;
        }
    });

    // Chart refs
    let chartCanvas = $state<HTMLCanvasElement | null>(null);
    let plChartCanvas = $state<HTMLCanvasElement | null>(null);
    let chartInstance: any = null;
    let plChartInstance: any = null;

    // Form State
    let tradeForm = $state({
        datetime: "",
        symbol: "",
        quantity: "",
        entry_price: "",
        exit_price: "",
    });
    let isSubmitting = $state(false);

    // Derived State
    let sortedTrades = $derived(
        [...trades].sort(
            (a, b) =>
                new Date(a.timestamp).getTime() -
                new Date(b.timestamp).getTime(),
        ),
    );

    let symbolTrades = $derived(
        selectedSymbol
            ? sortedTrades.filter((t) => t.symbol === selectedSymbol)
            : [],
    );
    let winningTrades = $derived(symbolTrades.filter((t) => t.pl > 0));
    let losingTrades = $derived(symbolTrades.filter((t) => t.pl <= 0));
    let symbolWinRate = $derived(
        symbolTrades.length > 0
            ? ((winningTrades.length / symbolTrades.length) * 100).toFixed(1)
            : "0",
    );

    // Stats
    let totalPL = $derived(trades.reduce((sum, t) => sum + t.pl, 0));
    let avgPL = $derived(trades.length > 0 ? totalPL / trades.length : 0);
    let globalWinningTrades = $derived(trades.filter((t) => t.pl > 0));
    let globalWinRate = $derived(
        trades.length > 0
            ? (globalWinningTrades.length / trades.length) * 100
            : 0,
    );

    // Effect to update charts
    $effect(() => {
        if (currentView === "main" && chartCanvas && sortedTrades) {
            updateMainChart();
        } else if (currentView === "detail" && plChartCanvas && symbolTrades) {
            updatePLChart();
        }
    });

    function updateMainChart() {
        if (chartInstance) chartInstance.destroy();
        if (!(window as any).Chart) return;

        const cumulativeData: number[] = [];
        const dateLabels: string[] = [];
        let cumulative = 0;

        sortedTrades.forEach((trade) => {
            cumulative += trade.pl;
            cumulativeData.push(cumulative);
            const date = new Date(trade.timestamp);
            dateLabels.push(
                date.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "2-digit",
                }),
            );
        });

        const ctx = chartCanvas!.getContext("2d");
        chartInstance = new (window as any).Chart(ctx, {
            type: "line",
            data: {
                labels: dateLabels,
                datasets: [
                    {
                        label: "Cumulative P&L",
                        data: cumulativeData,
                        borderColor: config.primary_action_color,
                        backgroundColor: `${config.primary_action_color}20`,
                        fill: true,
                        tension: 0.3,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        labels: {
                            color: config.text_color,
                            font: {
                                family: config.font_family,
                                size: config.font_size * 0.9,
                            },
                        },
                    },
                },
                scales: {
                    y: {
                        ticks: {
                            color: config.text_color,
                            font: {
                                family: config.font_family,
                                size: config.font_size * 0.85,
                            },
                        },
                        grid: { color: `${config.text_color}20` },
                    },
                    x: {
                        ticks: {
                            color: config.text_color,
                            font: {
                                family: config.font_family,
                                size: config.font_size * 0.85,
                            },
                            maxRotation: 45,
                            minRotation: 45,
                        },
                        grid: { color: `${config.text_color}20` },
                    },
                },
            },
        });
    }

    function updatePLChart() {
        if (plChartInstance) plChartInstance.destroy();
        if (!(window as any).Chart) return;

        const plValues = symbolTrades.map((t) => t.pl);
        if (plValues.length === 0) return;

        const bins = 10;
        const min = Math.min(...plValues);
        const max = Math.max(...plValues);
        const binSize = (max - min) / bins || 10; // Avoid div by zero

        const histogram = new Array(bins).fill(0);
        const binLabels: string[] = [];

        for (let i = 0; i < bins; i++) {
            const binStart = min + i * binSize;
            const binEnd = binStart + binSize;
            binLabels.push(`$${binStart.toFixed(0)}`);

            plValues.forEach((val) => {
                if (
                    val >= binStart &&
                    (i === bins - 1 ? val <= binEnd : val < binEnd)
                ) {
                    histogram[i]++;
                }
            });
        }

        const ctx = plChartCanvas!.getContext("2d");
        plChartInstance = new (window as any).Chart(ctx, {
            type: "bar",
            data: {
                labels: binLabels,
                datasets: [
                    {
                        label: "Number of Trades",
                        data: histogram,
                        backgroundColor: config.primary_action_color,
                        borderColor: config.secondary_action_color,
                        borderWidth: 1,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        labels: {
                            color: config.text_color,
                            font: {
                                family: config.font_family,
                                size: config.font_size * 0.9,
                            },
                        },
                    },
                },
                scales: {
                    y: {
                        ticks: {
                            color: config.text_color,
                            font: {
                                family: config.font_family,
                                size: config.font_size,
                            },
                        },
                        grid: { color: `${config.text_color}20` },
                    },
                    x: {
                        ticks: {
                            color: config.text_color,
                            font: {
                                family: config.font_family,
                                size: config.font_size,
                            },
                        },
                        grid: { color: `${config.text_color}20` },
                    },
                },
            },
        });
    }

    // Handle form submission result (fallback for non-enhanced submissions)
    $effect(() => {
        if (form && !isSubmitting) {
            if (form.success) {
                // Trade successfully added via server action
                tradeForm = {
                    datetime: "",
                    symbol: "",
                    quantity: "",
                    entry_price: "",
                    exit_price: "",
                };

                // If dataSdk is available, it will update trades via callback
                // Otherwise, update local state
                if (!(window as any).dataSdk && form.trade) {
                    trades = [
                        ...trades,
                        { ...form.trade, __backendId: form.trade.id },
                    ];
                }
            } else if (form.error) {
                showMessage(
                    form.error + (form.message ? `: ${form.message}` : ""),
                    true,
                );
            }
        }
    });

    async function handleDeleteTrade(tradeId: string) {
        const trade = trades.find((t) => t.__backendId === tradeId);
        if (!trade) return;

        if ((window as any).dataSdk) {
            const result = await (window as any).dataSdk.delete(trade);
            if (!result.isOk) showMessage("Failed to delete trade.", true);
        } else {
            trades = trades.filter((t) => t.__backendId !== tradeId);
        }
    }

    function showMessage(text: string, isError: boolean) {
        alert(text); // Simplified for MVP, or implement the toast
    }

    // Initialization
    onMount(async () => {
        // Client-side SDks
        if ((window as any).dataSdk) {
            await (window as any).dataSdk.init({
                onDataChanged: (d: any[]) => {
                    trades = d; // backend returns array
                },
            });
        }
        // We REMOVED the client-side ensurePortfolio call here because it's now done in +page.server.ts

        if ((window as any).elementSdk) {
            (window as any).elementSdk.init({
                defaultConfig,
                onConfigChange: (newConfig: any) => {
                    Object.keys(newConfig).forEach(
                        (k) => ((config as any)[k] = newConfig[k]),
                    );
                },
                mapToCapabilities: (cfg: typeof defaultConfig) => ({
                    recolorables: [],
                    fontEditable: {
                        get: () => config.font_family,
                        set: (v: string) => (config.font_family = v),
                    },
                    fontSizeable: {
                        get: () => config.font_size,
                        set: (v: number) => (config.font_size = v),
                    },
                }),
                mapToEditPanelValues: (cfg: typeof defaultConfig) =>
                    new Map([
                        [
                            "dashboard_title",
                            cfg.dashboard_title ||
                                defaultConfig.dashboard_title,
                        ],
                        [
                            "table_title",
                            cfg.table_title || defaultConfig.table_title,
                        ],
                        [
                            "chart_title",
                            cfg.chart_title || defaultConfig.chart_title,
                        ],
                    ]),
            });
        }
    });

    function selectSymbol(s: string) {
        selectedSymbol = s;
        currentView = "detail";
    }
</script>

<main
    class="w-full h-full p-8"
    style="background-color: {config.background_color}; color: {config.text_color}; font-family: {config.font_family}, monospace; font-size: {config.font_size}px;"
>
    <div class="max-w-7xl mx-auto">
        {#if currentView === "main"}
            <!-- Header -->
            <h1
                class="mb-8 font-bold"
                style="font-size: {config.font_size * 2}px;"
            >
                {config.dashboard_title}
            </h1>

            <!-- Add Trade Form -->
            <div
                class="mb-8 p-6 rounded-lg"
                style="background-color: {config.surface_color};"
            >
                <h2
                    class="mb-4 font-semibold"
                    style="font-size: {config.font_size * 1.3}px;"
                >
                    Add New Trade
                </h2>
                <form
                    method="POST"
                    action="?/addTrade"
                    use:enhance={({ formData, cancel }) => {
                        if (trades.length >= 999) {
                            showMessage(
                                "Maximum limit of 999 trades reached.",
                                true,
                            );
                            cancel();
                            return;
                        }
                        isSubmitting = true;
                        return async ({ result }) => {
                            isSubmitting = false;
                            // Don't call update() - it triggers page data reload which hangs
                            // Instead, handle the result client-side
                            if (result.type === "success") {
                                const data = result.data as any;
                                if (data?.trade) {
                                    // Add trade to local state
                                    trades = [
                                        ...trades,
                                        {
                                            ...data.trade,
                                            __backendId: data.trade.id,
                                        },
                                    ];
                                    // Clear form
                                    tradeForm = {
                                        datetime: "",
                                        symbol: "",
                                        quantity: "",
                                        entry_price: "",
                                        exit_price: "",
                                    };
                                    showMessage(
                                        "Trade added successfully!",
                                        false,
                                    );
                                }
                            } else if (result.type === "failure") {
                                const data = result.data as any;
                                showMessage(
                                    (data?.error as string) ||
                                        "Failed to add trade",
                                    true,
                                );
                            }
                        };
                    }}
                    class="grid grid-cols-2 gap-4"
                >
                    <div>
                        <label
                            class="block mb-2"
                            style="font-size: {config.font_size * 0.9}px;"
                            >Date & Time (optional)</label
                        >
                        <input
                            type="datetime-local"
                            name="datetime"
                            bind:value={tradeForm.datetime}
                            class="w-full px-3 py-2 rounded"
                            style="background-color: {config.background_color}; color: {config.text_color}; border: 1px solid {config.primary_action_color};"
                        />
                    </div>
                    <div>
                        <label
                            class="block mb-2"
                            style="font-size: {config.font_size * 0.9}px;"
                            >Symbol</label
                        >
                        <input
                            type="text"
                            name="symbol"
                            required
                            bind:value={tradeForm.symbol}
                            class="w-full px-3 py-2 rounded"
                            style="background-color: {config.background_color}; color: {config.text_color}; border: 1px solid {config.primary_action_color};"
                        />
                    </div>
                    <div>
                        <label
                            class="block mb-2"
                            style="font-size: {config.font_size * 0.9}px;"
                            >Quantity</label
                        >
                        <input
                            type="number"
                            name="quantity"
                            required
                            bind:value={tradeForm.quantity}
                            class="w-full px-3 py-2 rounded"
                            style="background-color: {config.background_color}; color: {config.text_color}; border: 1px solid {config.primary_action_color};"
                        />
                    </div>
                    <div>
                        <label
                            class="block mb-2"
                            style="font-size: {config.font_size * 0.9}px;"
                            >Entry Price</label
                        >
                        <input
                            type="number"
                            name="entry_price"
                            step="0.01"
                            required
                            bind:value={tradeForm.entry_price}
                            class="w-full px-3 py-2 rounded"
                            style="background-color: {config.background_color}; color: {config.text_color}; border: 1px solid {config.primary_action_color};"
                        />
                    </div>
                    <div>
                        <label
                            class="block mb-2"
                            style="font-size: {config.font_size * 0.9}px;"
                            >Exit Price</label
                        >
                        <input
                            type="number"
                            name="exit_price"
                            step="0.01"
                            required
                            bind:value={tradeForm.exit_price}
                            class="w-full px-3 py-2 rounded"
                            style="background-color: {config.background_color}; color: {config.text_color}; border: 1px solid {config.primary_action_color};"
                        />
                    </div>
                    <div class="col-span-2">
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            class="px-6 py-2 rounded font-semibold transition-all disabled:opacity-50"
                            style="background-color: {config.primary_action_color}; color: {config.text_color};"
                        >
                            {isSubmitting ? "Adding..." : "Add Trade"}
                        </button>
                    </div>
                </form>
            </div>

            <!-- Charts and Stats -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                <div
                    class="p-6 rounded-lg"
                    style="background-color: {config.surface_color};"
                >
                    <h2
                        class="mb-4 font-semibold"
                        style="font-size: {config.font_size * 1.3}px;"
                    >
                        {config.chart_title}
                    </h2>
                    <canvas bind:this={chartCanvas}></canvas>
                </div>

                <div
                    class="p-6 rounded-lg"
                    style="background-color: {config.surface_color};"
                >
                    <h2
                        class="mb-4 font-semibold"
                        style="font-size: {config.font_size * 1.3}px;"
                    >
                        Summary Stats
                    </h2>
                    {#if trades.length === 0}
                        <p>No trades yet.</p>
                    {:else}
                        <div class="space-y-3">
                            <div class="flex justify-between">
                                <span>Total Trades:</span>
                                <span class="font-semibold"
                                    >{trades.length}</span
                                >
                            </div>
                            <div class="flex justify-between">
                                <span>Total P&L:</span>
                                <span
                                    class="font-semibold"
                                    style="color: {totalPL >= 0
                                        ? '#10b981'
                                        : '#ef4444'};"
                                    >${totalPL.toFixed(2)}</span
                                >
                            </div>
                            <div class="flex justify-between">
                                <span>Average P&L:</span>
                                <span
                                    class="font-semibold"
                                    style="color: {avgPL >= 0
                                        ? '#10b981'
                                        : '#ef4444'};">${avgPL.toFixed(2)}</span
                                >
                            </div>
                            <div class="flex justify-between">
                                <span>Win Rate:</span>
                                <span class="font-semibold"
                                    >{globalWinRate.toFixed(1)}%</span
                                >
                            </div>
                        </div>
                    {/if}
                </div>
            </div>

            <!-- Table -->
            <div
                class="p-6 rounded-lg"
                style="background-color: {config.surface_color};"
            >
                <h2
                    class="mb-4 font-semibold"
                    style="font-size: {config.font_size * 1.3}px;"
                >
                    {config.table_title}
                </h2>
                <div class="overflow-x-auto">
                    <table class="w-full">
                        <thead>
                            <tr
                                style="border-bottom: 2px solid {config.primary_action_color};"
                            >
                                <th class="px-4 py-3 text-left font-semibold"
                                    >Symbol</th
                                >
                                <th class="px-4 py-3 text-right font-semibold"
                                    >Quantity</th
                                >
                                <th class="px-4 py-3 text-right font-semibold"
                                    >Entry</th
                                >
                                <th class="px-4 py-3 text-right font-semibold"
                                    >Exit</th
                                >
                                <th class="px-4 py-3 text-right font-semibold"
                                    >P&L</th
                                >
                                <th class="px-4 py-3 text-right font-semibold"
                                    >Actions</th
                                >
                            </tr>
                        </thead>
                        <tbody>
                            {#each sortedTrades as trade}
                                <tr
                                    style="border-bottom: 1px solid {config.primary_action_color}30;"
                                >
                                    <td class="px-4 py-3">
                                        <button
                                            class="font-semibold hover:opacity-80 transition-opacity"
                                            style="color: {config.primary_action_color};"
                                            onclick={() =>
                                                selectSymbol(trade.symbol)}
                                        >
                                            {trade.symbol}
                                        </button>
                                    </td>
                                    <td class="px-4 py-3 text-right"
                                        >{trade.quantity}</td
                                    >
                                    <td class="px-4 py-3 text-right"
                                        >${trade.entry_price.toFixed(2)}</td
                                    >
                                    <td class="px-4 py-3 text-right"
                                        >${trade.exit_price.toFixed(2)}</td
                                    >
                                    <td
                                        class="px-4 py-3 text-right font-semibold"
                                        style="color: {trade.pl >= 0
                                            ? '#10b981'
                                            : '#ef4444'};"
                                        >${trade.pl.toFixed(2)}</td
                                    >
                                    <td class="px-4 py-3 text-center">
                                        <button
                                            class="px-3 py-1 rounded transition-all"
                                            style="background-color: {config.secondary_action_color}; font-size: {config.font_size *
                                                0.85}px;"
                                            onclick={() =>
                                                handleDeleteTrade(
                                                    trade.__backendId,
                                                )}>Delete</button
                                        >
                                    </td>
                                </tr>
                            {/each}
                        </tbody>
                    </table>
                </div>
            </div>
        {:else if currentView === "detail"}
            <button
                class="mb-6 px-4 py-2 rounded font-semibold transition-all"
                style="background-color: {config.secondary_action_color}; color: {config.text_color};"
                onclick={() => (currentView = "main")}
                >← Back to Dashboard</button
            >

            <h1
                class="mb-8 font-bold"
                style="font-size: {config.font_size * 2}px;"
            >
                {selectedSymbol} Analytics
            </h1>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                <div
                    class="p-6 rounded-lg"
                    style="background-color: {config.surface_color};"
                >
                    <h2
                        class="mb-4 font-semibold"
                        style="font-size: {config.font_size * 1.3}px;"
                    >
                        Win Rate
                    </h2>
                    <div
                        class="flex items-center justify-center"
                        style="height: 200px;"
                    >
                        <div class="text-center">
                            <div
                                class="mb-4 font-bold"
                                style="font-size: {config.font_size *
                                    3}px; color: {config.primary_action_color};"
                            >
                                {symbolWinRate}%
                            </div>
                            <div>
                                {winningTrades.length} wins / {losingTrades.length}
                                losses
                            </div>
                        </div>
                    </div>
                    <div class="mt-4 flex h-8 rounded overflow-hidden">
                        <div
                            style="width: {parseFloat(
                                symbolWinRate as string,
                            )}%; background-color: {config.primary_action_color};"
                        ></div>
                        <div
                            style="width: {100 -
                                parseFloat(
                                    symbolWinRate as string,
                                )}%; background-color: {config.secondary_action_color};"
                        ></div>
                    </div>
                </div>

                <div
                    class="p-6 rounded-lg"
                    style="background-color: {config.surface_color};"
                >
                    <h2
                        class="mb-4 font-semibold"
                        style="font-size: {config.font_size * 1.3}px;"
                    >
                        P&L Distribution
                    </h2>
                    <canvas bind:this={plChartCanvas}></canvas>
                </div>
            </div>

            <div
                class="p-6 rounded-lg"
                style="background-color: {config.surface_color};"
            >
                <h2
                    class="mb-4 font-semibold"
                    style="font-size: {config.font_size * 1.3}px;"
                >
                    Trade Details
                </h2>
                <div class="overflow-x-auto">
                    <table class="w-full">
                        <thead>
                            <tr
                                style="border-bottom: 2px solid {config.primary_action_color};"
                            >
                                <th class="px-4 py-3 text-right font-semibold"
                                    >Quantity</th
                                >
                                <th class="px-4 py-3 text-right font-semibold"
                                    >Entry</th
                                >
                                <th class="px-4 py-3 text-right font-semibold"
                                    >Exit</th
                                >
                                <th class="px-4 py-3 text-right font-semibold"
                                    >P&L</th
                                >
                                <th class="px-4 py-3 text-left font-semibold"
                                    >Date</th
                                >
                            </tr>
                        </thead>
                        <tbody>
                            {#each symbolTrades as trade}
                                <tr
                                    style="border-bottom: 1px solid {config.primary_action_color}30;"
                                >
                                    <td class="px-4 py-3 text-right"
                                        >{trade.quantity}</td
                                    >
                                    <td class="px-4 py-3 text-right"
                                        >${trade.entry_price.toFixed(2)}</td
                                    >
                                    <td class="px-4 py-3 text-right"
                                        >${trade.exit_price.toFixed(2)}</td
                                    >
                                    <td
                                        class="px-4 py-3 text-right font-semibold"
                                        style="color: {trade.pl >= 0
                                            ? '#10b981'
                                            : '#ef4444'};"
                                        >${trade.pl.toFixed(2)}</td
                                    >
                                    <td class="px-4 py-3"
                                        >{new Date(
                                            trade.timestamp,
                                        ).toLocaleDateString()}</td
                                    >
                                </tr>
                            {/each}
                        </tbody>
                    </table>
                </div>
            </div>
        {/if}
    </div>
</main>
