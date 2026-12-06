import { ArrowUpRight, BriefcaseBusiness, Home, Laptop } from 'lucide-react';
import { categoryByName, isLive, type CategoryIcon, type Product } from '../lib/site';

export function CategoryIconView({ icon, size = 48 }: { icon?: CategoryIcon; size?: number }) {
  if (icon === 'laptop') return <Laptop size={size} />;
  if (icon === 'home') return <Home size={size} />;
  return <BriefcaseBusiness size={size} />;
}

export default function ProductCard({ p, index, live = isLive }: { p: Product; index: number; live?: boolean }) {
  const cat = categoryByName(p.category);
  return (
    <article className="product">
      <div className={`productvisual visual${index % 4}`}>
        <span>{p.category}</span>
        <div className="visualicon"><CategoryIconView icon={cat?.icon} /></div>
        <small>{live ? "EDITOR'S PICK" : 'EDITORIAL IDEA'}</small>
      </div>
      <div className="productbody">
        <div className="productmeta">
          <span>{p.brand || p.id}</span>
          <span className="sample">{live ? (p.lastVerified ? `Checked ${p.lastVerified}` : '') : 'Sample idea'}</span>
        </div>
        <h3>{p.name}</h3>
        <p>{p.summary}</p>
        {p.audience && <div className="audience">Useful for: {p.audience}</div>}
        <div className="productfoot">
          <span>{p.specs || 'Check current price and details on the retailer page.'}</span>
          {p.link ? (
            <a className="arrow" href={p.link} target="_blank" rel="sponsored nofollow noopener" aria-label={`View ${p.name} on Amazon (affiliate link)`}>
              <ArrowUpRight size={17} />
            </a>
          ) : (
            <span className="arrow"><ArrowUpRight size={17} /></span>
          )}
        </div>
        {p.link && (
          <a className="buylink" href={p.link} target="_blank" rel="sponsored nofollow noopener">
            Check price on Amazon <ArrowUpRight size={14} />
          </a>
        )}
      </div>
    </article>
  );
}

export function ProductNote({ live = isLive }: { live?: boolean } = {}) {
  return live ? (
    <p className="demo-note">
      Links marked &quot;Check price on Amazon&quot; are affiliate links. We may earn a commission at no extra cost to you.
      Prices and availability can change, so check the retailer page before buying.
    </p>
  ) : (
    <p className="demo-note">
      These are sample content concepts, not live Amazon listings or verified deals. Product links will be added only
      after review and approval.
    </p>
  );
}
