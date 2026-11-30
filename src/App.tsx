import { useEffect, useState } from 'react';
import { Shell } from './components/Shell.tsx';
import { AlmanacPage } from './pages/AlmanacPage.tsx';
import { BaziPage } from './pages/BaziPage.tsx';
import { DeskPage } from './pages/DeskPage.tsx';
import { FengshuiPage } from './pages/FengshuiPage.tsx';
import { DreamsPage } from './pages/DreamsPage.tsx';
import { LiuyaoPage } from './pages/LiuyaoPage.tsx';
import { LotsPage } from './pages/LotsPage.tsx';
import { MatchPage } from './pages/MatchPage.tsx';
import { NamingPage } from './pages/NamingPage.tsx';
import { QimenPage } from './pages/QimenPage.tsx';
import { TarotPage } from './pages/TarotPage.tsx';
import { ZiweiPage } from './pages/ZiweiPage.tsx';
import { AstroPage, KlinePage, LenoPage, LiurenPage, MeihuaPage, XiaoPage, ZheriPage } from './pages/NewModules.tsx';
import { ALL_PAGES, type PageId } from './components/nav-data.ts';
import { ProfileProvider } from './state.tsx';

const PAGES: PageId[] = ['desk', ...ALL_PAGES];

function readHash(): PageId {
  const id = window.location.hash.replace('#', '');
  if (id === 'zodiac') return 'astro';
  return (PAGES as string[]).includes(id) ? id as PageId : 'desk';
}

export default function App() {
  const [page, setPage] = useState<PageId>(readHash);
  useEffect(() => {
    const onHash = () => setPage(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  function go(id: PageId) {
    window.location.hash = id;
    setPage(id);
  }
  return (
    <ProfileProvider>
      <Shell page={page} go={go}>
        {page === 'desk' && <DeskPage go={go} />}
        {page === 'bazi' && <BaziPage />}
        {page === 'ziwei' && <ZiweiPage />}
        {page === 'qimen' && <QimenPage />}
        {page === 'fengshui' && <FengshuiPage />}
        {page === 'almanac' && <AlmanacPage />}
        {page === 'lots' && <LotsPage />}
        {page === 'dreams' && <DreamsPage />}
        {page === 'naming' && <NamingPage />}
        {page === 'match' && <MatchPage />}
        {page === 'liuyao' && <LiuyaoPage />}
        {page === 'meihua' && <MeihuaPage />}
        {page === 'liuren' && <LiurenPage />}
        {page === 'xiaoliuren' && <XiaoPage />}
        {page === 'tarot' && <TarotPage />}
        {page === 'lenormand' && <LenoPage />}
        {page === 'astro' && <AstroPage />}
        {page === 'zheri' && <ZheriPage />}
        {page === 'kline' && <KlinePage />}
      </Shell>
    </ProfileProvider>
  );
}
