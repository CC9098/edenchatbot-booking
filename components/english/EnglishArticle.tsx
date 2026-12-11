import { articleHeadingId, articleReadMinutes, englishBookingUrl, englishDoctors, englishServices, relatedArticles, type EnglishArticle } from '@/content/english/site';
import { Artwork, Breadcrumb, FurtherReading, Prose, TextLink } from './EnglishCommon';
import { EnglishReadingProgress } from './EnglishSiteChrome';

const acupunctureReading = new Set([
  'acupuncture-while-taking-medicines',
  'how-many-acupuncture-needles',
  'spinal-manual-treatment-and-jiaji-acupuncture',
  'jaw-pain-and-temporomandibular-disorder',
]);

export function EnglishArticlePage({ article }: { article: EnglishArticle }) {
  const service = englishServices.find(item => item.category === article.category)!;
  const headings = Array.from(article.body.matchAll(/^## (.+)$/gm), match => match[1]);
  const date = new Intl.DateTimeFormat('en-HK', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Hong_Kong' }).format(new Date(`${article.metadata.modified}T00:00:00+08:00`));
  const doctors = englishDoctors.filter(doctor => doctor.booking && service.doctors.includes(doctor.id));
  return <><EnglishReadingProgress /><div className="wrap"><Breadcrumb title={article.category} parent="Journal" href="/en/journal" /></div>
    <header className="article-heading wrap has-art"><div className="article-title-block"><h1>{article.title}</h1><p className="lede">{article.description}</p><p className="byline"><a href="/en/about#editorial-team" rel="author">Eden editorial team</a><span>{articleReadMinutes(article)} min read</span><span>Updated <time dateTime={article.metadata.modified}>{date}</time></span></p>{article.metadata.original_author === 'lee' && <p className="original-credit">Original article: <a href="/en/practitioners/lee">Dr. Lee 李芊霖</a></p>}<div className="article-header-actions"><TextLink href={englishBookingUrl()} button>Book a consultation</TextLink><TextLink href="#article-booking">Choose a practitioner</TextLink></div></div><figure className="article-theme"><Artwork article={article} eager /></figure></header>
    <div className="article-layout wrap"><aside className="contents"><details open><summary>In this article</summary>{headings.map(heading => <a key={heading} href={`#${articleHeadingId(heading)}`}>{heading}</a>)}</details></aside><article className="prose article-body"><Prose text={article.body} /><div className="sources"><h2>References</h2><a href={article.sourceUrl}>Eden Clinic — Chinese original</a>{article.reference && <a href={article.reference[1]}>{article.reference[0]}</a>}</div><div id="article-booking"><section className="article-care" aria-label="Book a consultation"><h2>{article.category}</h2><p>{service.intro}</p><div className="article-booking-actions"><TextLink href={englishBookingUrl()} button>Book a consultation</TextLink><TextLink href="/en/clinics">Find a clinic</TextLink>{acupunctureReading.has(article.slug) && <TextLink href="/en/acupuncture">Acupuncture appointments and fees</TextLink>}</div><div className="article-booking-doctors">{doctors.map(doctor => <div key={doctor.id} className="booking-doctor"><a className="booking-doctor-person" href={`/en/practitioners/${doctor.id}`}><img src={`/english/assets/${doctor.id}.webp`} alt={`${doctor.name} ${doctor.zh}`} width={512} height={512} loading="lazy" /><span>{doctor.name} <span lang="zh-Hant">{doctor.zh}</span><small>View profile</small></span></a><TextLink href={englishBookingUrl(doctor.id)} button>Book {doctor.name}</TextLink></div>)}</div><TextLink href={`/en/care/${service.slug}`}>More about this care</TextLink></section></div></article></div><FurtherReading articles={relatedArticles(article)} /></>;
}
