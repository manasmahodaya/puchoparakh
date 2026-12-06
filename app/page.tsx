'use client';

import { useMemo, useState } from 'react';
import { Search, ArrowUpRight, ShieldCheck, Sparkles, Menu, ShoppingBag, Zap, Home, Laptop, BriefcaseBusiness } from 'lucide-react';

import approvedProducts from '../data/products.json';
import sampleProducts from '../data/sample-products.json';

type Product = { id:string; name:string; category:string; summary:string; audience?:string; specs?:string; link?:string; brand?:string; lastVerified?:string; };

// Approved products come from the Google Sheets export (npm run sync-products).
// Until at least one product is approved, the site shows clearly labelled sample concepts.
const isLive = (approvedProducts as Product[]).length > 0;
const products: Product[] = isLive ? (approvedProducts as Product[]) : (sampleProducts as Product[]);
const categories = ['All','Tech & Gadgets','Home & Kitchen','Work From Home'];
export default function HomePage() {
 const [category,setCategory] = useState('All');
 const [query,setQuery] = useState('');
 const [menuOpen,setMenuOpen] = useState(false);
 const filtered = useMemo(()=>products.filter(p=>(category==='All'||p.category===category)&&(`${p.name} ${p.summary} ${p.category}`).toLowerCase().includes(query.toLowerCase())),[category,query]);
 return <main>
  <header className={`nav${menuOpen?' open':''}`}><a className="brand" href="#"><span className="brandmark"><ShoppingBag size={21}/></span><span>Smart Shopping <b>India</b></span></a><nav onClick={()=>setMenuOpen(false)}><a href="#categories">Categories</a><a href="#guides">Buying guides</a><a href="#about">About</a></nav><a className="navcta" href="#latest">Explore finds <ArrowUpRight size={16}/></a><button className="mobilemenu" aria-label="Menu" aria-expanded={menuOpen} onClick={()=>setMenuOpen(o=>!o)}><Menu/></button></header>
  <section className="hero">
   <div className="herocopy"><div className="eyebrow"><Sparkles size={15}/> SMART PICKS. BETTER DECISIONS.</div><h1>Useful finds.<br/><em>Smarter shopping.</em></h1><p>Practical product ideas, honest buying tips and helpful discoveries for everyday life in India. No noise, just recommendations worth exploring.</p><div className="heroactions"><a className="primary" href="#latest">Explore recommendations <ArrowUpRight size={17}/></a><a className="secondary" href="#about">How we choose</a></div><div className="trust"><ShieldCheck size={16}/> Independent editorial recommendations · Affiliate disclosure below</div></div>
   <div className="heroart"><div className="orbit orbit1"></div><div className="orbit orbit2"></div><div className="hero-card card-a"><span className="cardicon"><Laptop/></span><b>Work smarter</b><small>Desk & tech essentials</small></div><div className="hero-card card-b"><span className="cardicon orange"><Home/></span><b>Live better</b><small>Useful home finds</small></div><div className="hero-card card-c"><span className="cardicon green"><Zap/></span><b>Spend thoughtfully</b><small>Guides before you buy</small></div><div className="hero-center"><ShoppingBag size={62}/><span>SMART<br/>FINDS</span></div></div>
  </section>
  <section className="ticker"><span>THOUGHTFUL PICKS</span><i>✳</i><span>USEFUL EVERYDAY PRODUCTS</span><i>✳</i><span>BUYING GUIDES</span><i>✳</i><span>HINGLISH + ENGLISH</span></section>
  <section className="section" id="latest"><div className="sectionhead"><div><div className="eyebrow">THE EDITOR'S SHORTLIST</div><h2>Explore useful finds</h2><p>Ideas to help you research your next purchase.</p></div><div className="searchbox"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search recommendations"/></div></div>
   <div className="filters" id="categories">{categories.map(c=><button key={c} className={category===c?'active':''} onClick={()=>setCategory(c)}>{c}</button>)}</div>
   <div className="productgrid">{filtered.map((p,i)=><article className="product" key={p.id}><div className={`productvisual visual${i%4}`}><span>{p.category}</span><div className="visualicon">{p.category==='Tech & Gadgets'?<Laptop size={48}/>:p.category==='Home & Kitchen'?<Home size={48}/>:<BriefcaseBusiness size={48}/>}</div><small>{isLive?'EDITOR\'S PICK':'EDITORIAL IDEA'}</small></div><div className="productbody"><div className="productmeta"><span>{p.brand||p.id}</span><span className="sample">{isLive?(p.lastVerified?`Checked ${p.lastVerified}`:''):'Sample idea'}</span></div><h3>{p.name}</h3><p>{p.summary}</p>{p.audience&&<div className="audience">Useful for: {p.audience}</div>}<div className="productfoot"><span>{p.specs||'Check current price and details on the retailer page.'}</span>{p.link?<a className="arrow" href={p.link} target="_blank" rel="sponsored nofollow noopener" aria-label={`View ${p.name} on Amazon (affiliate link)`}><ArrowUpRight size={17}/></a>:<span className="arrow"><ArrowUpRight size={17}/></span>}</div>{p.link&&<a className="buylink" href={p.link} target="_blank" rel="sponsored nofollow noopener">Check price on Amazon <ArrowUpRight size={14}/></a>}</div></article>)}</div>
   {filtered.length===0&&<div className="empty">No recommendations match that search. Try another term.</div>}
   {isLive?<p className="demo-note">Links marked &quot;Check price on Amazon&quot; are affiliate links. We may earn a commission at no extra cost to you. Prices and availability can change, so check the retailer page before buying.</p>:<p className="demo-note">These are sample content concepts, not live Amazon listings or verified deals. Product links will be added only after review and approval.</p>}
  </section>
  <section className="guideband" id="guides"><div><div className="eyebrow light">BUY WITH CONFIDENCE</div><h2>Research first.<br/><em>Purchase smarter.</em></h2><p>Our goal is to make product discovery clearer with practical use cases, key checks and straightforward buying guidance.</p><a className="lightbtn" href="#about">Our approach <ArrowUpRight size={16}/></a></div><div className="guidepoints"><div><span>01</span><b>Useful over viral</b><small>We prioritise everyday utility.</small></div><div><span>02</span><b>Clarity over hype</b><small>We explain what to check before buying.</small></div><div><span>03</span><b>Transparency always</b><small>Affiliate relationships are disclosed.</small></div></div></section>
  <section className="about section" id="about"><div className="eyebrow">ABOUT SMART SHOPPING INDIA</div><h2>Shopping content with a little more thought.</h2><p>We curate product ideas and educational buying content for Indian consumers. We aim to explain who a product may suit, what specifications to compare and what to verify before placing an order.</p><div className="disclosure"><ShieldCheck/><div><b>Affiliate disclosure</b><p>As an Amazon Associate I earn from qualifying purchases. Some links on this website may be affiliate links. If you purchase through them, we may earn a commission at no additional cost to you. Recommendations are editorial and do not guarantee product performance, price or availability.</p></div></div></section>
  <footer><a className="brand" href="#"><span className="brandmark"><ShoppingBag size={19}/></span><span>Smart Shopping <b>India</b></span></a><div><a href="#about">About</a><a href="/affiliate-disclosure.html">Affiliate disclosure</a><a href="/privacy.html">Privacy</a></div><small>© {new Date().getFullYear()} Smart Shopping India. Independent product discovery platform.</small></footer>
 </main>;
}
