import { useEffect, useState } from 'react';
import { Shell, type PageId } from './components/Shell.tsx';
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
import { ZodiacPage } from './pages/ZodiacPage.tsx';
import { ProfileProvider } from './state.tsx';

const PAGES: PageId[] = ['desk', 'bazi', 'ziwei', 'qimen', 'lots', 'dreams', 'naming', 'match', 'almanac', 'fengshui', 'liuyao', 'tarot', 'zodiac'];

function readHash(): PageId {
  const id = window.location.hash.replace('#', '') as PageId;
  return PAGES.includes(id) ? id : 'desk';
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
        {page === 'tarot' && <TarotPage />}
        {page === 'zodiac' && <ZodiacPage />}
      </Shell>
    </ProfileProvider>
  );
}
