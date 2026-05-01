'use client';

import { useEffect, useRef } from 'react';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement,
  LineElement, PointElement,
  Tooltip, Legend, BarController, LineController,
} from 'chart.js';
import { useTheme } from '@/components/providers/ThemeProvider';

ChartJS.register(
  CategoryScale, LinearScale, BarElement,
  LineElement, PointElement,
  Tooltip, Legend, BarController, LineController,
);

interface Dataset { label: string; data: number[]; color: string; barColors?: string[]; }

interface Props {
  labels: string[];
  datasets: Dataset[];
  height?: number;
  fill?: boolean;
}

export function BarChart({ labels, datasets, height = 260, fill = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<ChartJS | null>(null);
  const { theme } = useTheme();

  useEffect(() => {
    if (!canvasRef.current) return;
    chartRef.current?.destroy();

    const isDark = theme === 'dark';
    const tickColor  = isDark ? '#94a3b8' : '#64748b';
    const gridColor  = isDark ? '#334155' : '#e2e8f0';

    chartRef.current = new ChartJS(canvasRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: datasets.map(d => ({
          label: d.label,
          data: d.data,
          backgroundColor: d.barColors ? d.barColors.map(c => c + 'cc') : d.color + 'cc',
          borderColor: d.barColors ?? d.color,
          borderWidth: 1,
          borderRadius: 4,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: tickColor, font: { size: 11 } } },
          tooltip: { callbacks: { label: ctx => ` ${(ctx.parsed.y ?? 0).toLocaleString('id-ID')} kg` } },
        },
        scales: {
          x: { ticks: { color: tickColor, font: { size: 11 } }, grid: { color: gridColor } },
          y: {
            ticks: {
              color: tickColor,
              font: { size: 11 },
              callback: v => `${Number(v).toLocaleString('id-ID')} kg`,
            },
            grid: { color: gridColor },
          },
        },
      },
    });

    return () => { chartRef.current?.destroy(); };
  }, [labels, datasets, theme]);

  if (fill) {
    return (
      <div className="relative w-full h-full">
        <canvas ref={canvasRef} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%' }} />
      </div>
    );
  }
  return <canvas ref={canvasRef} style={{ height }} />;
}

export function LineChart({ labels, datasets, height = 260, fill = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<ChartJS | null>(null);
  const { theme } = useTheme();

  useEffect(() => {
    if (!canvasRef.current) return;
    chartRef.current?.destroy();

    const isDark = theme === 'dark';
    const tickColor = isDark ? '#a1a1aa' : '#64748b';
    const gridColor = isDark ? '#3f3f46' : '#e2e8f0';
    const zeroColor = isDark ? '#71717a' : '#94a3b8';

    const zeroPlugin = {
      id: 'zeroLine',
      afterDraw(chart: ChartJS) {
        const yScale = chart.scales['y'];
        if (!yScale) return;
        const y = yScale.getPixelForValue(0);
        const ctx2 = chart.ctx;
        ctx2.save();
        ctx2.beginPath();
        ctx2.moveTo(chart.chartArea.left, y);
        ctx2.lineTo(chart.chartArea.right, y);
        ctx2.lineWidth = 1.5;
        ctx2.strokeStyle = zeroColor;
        ctx2.setLineDash([6, 4]);
        ctx2.stroke();
        ctx2.restore();
      },
    };

    chartRef.current = new ChartJS(canvasRef.current, {
      type: 'line',
      plugins: [zeroPlugin],
      data: {
        labels,
        datasets: datasets.map(d => ({
          label: d.label,
          data: d.data,
          borderColor: d.color,
          backgroundColor: d.color + '22',
          borderWidth: 2,
          pointRadius: 5,
          pointHoverRadius: 7,
          pointBackgroundColor: d.data.map(v => (v as number) >= 0 ? '#0d9488' : '#ef4444'),
          pointBorderColor: d.data.map(v => (v as number) >= 0 ? '#0d9488' : '#ef4444'),
          tension: 0.3,
          fill: false,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: tickColor, font: { size: 11 } } },
          tooltip: { callbacks: { label: ctx => ` ${(ctx.parsed.y ?? 0).toLocaleString('id-ID')} kg` } },
        },
        scales: {
          x: { ticks: { color: tickColor, font: { size: 11 } }, grid: { color: gridColor } },
          y: {
            ticks: {
              color: tickColor,
              font: { size: 11 },
              callback: v => `${Number(v).toLocaleString('id-ID')} kg`,
            },
            grid: { color: gridColor },
          },
        },
      },
    });

    return () => { chartRef.current?.destroy(); };
  }, [labels, datasets, theme]);

  if (fill) {
    return (
      <div className="relative w-full h-full">
        <canvas ref={canvasRef} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%' }} />
      </div>
    );
  }
  return <canvas ref={canvasRef} style={{ height }} />;
}
