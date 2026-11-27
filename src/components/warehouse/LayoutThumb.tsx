import { isPlainRect, shapePolygon, type Layout } from '../../lib/warehouseLayout';

// Small static picture of a floor plan (cards in the Warehouse Layout list). No interaction, no labels.
const path = (pts: Array<[number, number]>) => `M${pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(' L')} Z`;

export default function LayoutThumb({ layout, className }: { layout: Layout; className?: string }) {
  return (
    <svg className={`wl-thumb ${className ?? ''}`} viewBox={`-1 -1 ${layout.cols + 2} ${layout.rows + 2}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {layout.outline && layout.outline.length >= 3
        ? <path d={path(layout.outline)} className="wl-thumb-floor" />
        : <rect x="0" y="0" width={layout.cols} height={layout.rows} rx="0.6" className="wl-thumb-floor" />}
      {layout.shapes.map((s) => (isPlainRect(s)
        ? <rect key={s.id} x={s.x + 0.1} y={s.y + 0.1} width={Math.max(0.2, s.w - 0.2)} height={Math.max(0.2, s.h - 0.2)} rx="0.2" className={`wl-thumb-shape k-${s.kind}${s.role ? ` r-${s.role}` : ''}`} />
        : <path key={s.id} d={path(shapePolygon(s))} className={`wl-thumb-shape k-${s.kind}${s.role ? ` r-${s.role}` : ''}`} />))}
    </svg>
  );
}
