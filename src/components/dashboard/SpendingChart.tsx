import { Bar, BarChart, LabelList, Tooltip, XAxis, YAxis, type TooltipContentProps, type TooltipValueType } from 'recharts'
import { formatMoney } from '../../lib/money'

export interface SpendingDatum {
  name: string
  cents: number
  /** Whole-number percent of this month's spending. */
  percent: number
}

const ROW_HEIGHT = 36

function ChartTooltip({ active, payload }: TooltipContentProps<TooltipValueType, string | number>) {
  const datum = payload?.[0]?.payload as SpendingDatum | undefined
  if (!active || !datum) return null
  return (
    <div className="rounded-tile bg-ink px-3 py-2 text-caption text-surface">
      <span className="font-semibold">{datum.name}</span> · {datum.percent}% of spending
    </div>
  )
}

/**
 * Spending by category this month, as horizontal bars (best for comparing
 * named categories). One series, so one color and no legend. Values are
 * labelled at the bar ends, so no number axis is needed.
 */
export function SpendingChart({ data }: { data: SpendingDatum[] }) {
  return (
    <figure className="flex flex-col">
      {/* Screen readers get the table below; the SVG is visual only. */}
      <div aria-hidden className="text-ink">
        <BarChart
          layout="vertical"
          data={data}
          responsive
          style={{ width: '100%', height: data.length * ROW_HEIGHT }}
          margin={{ top: 0, right: 56, bottom: 0, left: 0 }}
          accessibilityLayer={false}
        >
          <XAxis type="number" dataKey="cents" hide domain={[0, 'dataMax']} />
          <YAxis
            type="category"
            dataKey="name"
            width="auto"
            axisLine={false}
            tickLine={false}
            // Recharts writes fill as an inline style, so pass currentColor (ink, from the wrapper).
            tick={{ fill: 'currentColor', className: 'text-caption font-medium' }}
          />
          <Tooltip cursor={false} content={ChartTooltip} />
          <Bar dataKey="cents" fill="currentColor" barSize={10} radius={[0, 4, 4, 0]}>
            <LabelList
              dataKey="cents"
              position="right"
              formatter={(value) => formatMoney(Number(value), { whole: true })}
              fill="currentColor"
              className="font-display text-caption font-semibold"
            />
          </Bar>
        </BarChart>
      </div>

      {/* Hidden on a div: tables ignore overflow, so an sr-only table can stick out of the page with large text. */}
      <div className="sr-only">
        <table>
          <caption>Spending by category this month</caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Spent</th>
              <th scope="col">Share</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.name}>
                <th scope="row">{d.name}</th>
                <td>{formatMoney(d.cents)}</td>
                <td>{d.percent}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}
