"use client";

import { useEffect, useRef } from "react";
import { CandlestickSeries, ColorType, createChart, createSeriesMarkers, HistogramSeries, type UTCTimestamp } from "lightweight-charts";
import type { Candle } from "@/lib/types";

/** Hourly candles with volume; optional markers at note times. */
export function CandleChart({ candles, marks = [] }: { candles: Candle[]; marks?: number[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = createChart(ref.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: "#93a1ad" },
      grid: { vertLines: { color: "#141d26" }, horzLines: { color: "#141d26" } },
      timeScale: { timeVisible: true, secondsVisible: false },
    });
    const s = chart.addSeries(CandlestickSeries, {
      upColor: "#2dd4bf",
      downColor: "#f43f5e",
      wickUpColor: "#2dd4bf",
      wickDownColor: "#f43f5e",
      borderVisible: false,
      priceFormat: { type: "price", precision: 8, minMove: 0.00000001 },
    });
    s.setData(candles.map(([t, o, h, l, c]) => ({ time: t as UTCTimestamp, open: o, high: h, low: l, close: c })));
    const v = chart.addSeries(HistogramSeries, { priceScaleId: "vol", color: "#334155", priceFormat: { type: "volume" } });
    v.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    v.setData(candles.map((c) => ({ time: c[0] as UTCTimestamp, value: c[5] })));
    if (marks.length && candles.length) {
      const m = marks
        .map((t) => candles.find((c) => c[0] + 3600 > t)?.[0])
        .filter((t): t is number => t !== undefined)
        .map((t) => ({ time: t as UTCTimestamp, position: "aboveBar" as const, shape: "circle" as const, color: "#facc15", text: "note" }));
      createSeriesMarkers(s, m);
    }
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [candles, marks]);
  return <div ref={ref} className="h-[360px] w-full" />;
}
