'use client';

import ProductCard, { ProductNote } from './ProductCard';
import { useProducts } from '../lib/live';

export default function LiveProductGrid({ category }: { category: string }) {
  const { products, live } = useProducts();
  const items = products.filter(p => p.category === category);
  return (
    <>
      {items.length > 0 ? (
        <div className="productgrid">{items.map((p, i) => <ProductCard key={p.id} p={p} index={i} live={live} />)}</div>
      ) : (
        <div className="empty">New recommendations for this category are being reviewed. Check back soon.</div>
      )}
      <ProductNote live={live} />
    </>
  );
}
