'use client';

import { useEffect, useRef } from 'react';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement,
  Tooltip, Legend, BarController,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend, BarController);

interface Dataset { label: string; data: number[]; color: string; }

interface Props {
  labels: string[];
  datasets: Dataset[];
  height?: number;
}

export function BarChart({ labels, datasets, height = 260 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<ChartJS | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    chartRef.current?.destroy();

    chartRef.current = new ChartJS(canvasRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: datasets.map(d => ({
          label: d.label,
          data: d.data,
          backgroundColor: d.color + 'cc',
          borderColor: d.color,
          borderWidth: 1,
          borderRadius: 4,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: '#8b949e', font: { size: 11 } } },
          tooltip: { callbacks: { label: ctx => ` ${(ctx.parsed.y ?? 0).toLocaleString('id-ID')} kg` } },
        },
        scales: {
          x: { ticks: { color: '#8b949e', font: { size: 11 } }, grid: { color: '#30363d' } },
          y: {
            ticks: {
              color: '#8b949e',
              font: { size: 11 },
              callback: v => `${Number(v).toLocaleString('id-ID')} kg`,
            },
            grid: { color: '#30363d' },
          },
        },
      },
    });

    return () => { chartRef.current?.destroy(); };
  }, [labels, datasets]);

  return <canvas ref={canvasRef} style={{ height }} />;
}
