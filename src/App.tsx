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
import { GroupPage } from './pages/GroupPage.tsx';
import { readRoute, routeHash, type RouteId } from './components/nav-data.ts';
import { ProfileProvider } from './state.tsx';

export default function App() {
  const [page, setPage] = useState<RouteId>(readRoute(window.location.hash));
  useEffect(() => {
    const onHash = () => setPage(readRoute(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  function go(id: RouteId) {
    window.location.hash = routeHash(id);
    setPage(id);
  }
  const feature = page.startsWith('group-') ? null : page;
  return (
    <ProfileProvider>
      <Shell page={page} go={go}>
        {page === 'desk' && <DeskPage go={go} />}
        {page.startsWith('group-') && <GroupPage slug={page.slice('group-'.length) as 'mingli' | 'zhanbu' | 'qianpai' | 'tangwu'} go={go} />}
        {feature === 'bazi' && <BaziPage />}
        {feature === 'ziwei' && <ZiweiPage />}
        {feature === 'qimen' && <QimenPage />}
        {feature === 'fengshui' && <FengshuiPage />}
        {feature === 'almanac' && <AlmanacPage />}
        {feature === 'lots' && <LotsPage />}
        {feature === 'dreams' && <DreamsPage />}
        {feature === 'naming' && <NamingPage />}
        {feature === 'match' && <MatchPage />}
        {feature === 'liuyao' && <LiuyaoPage />}
        {feature === 'meihua' && <MeihuaPage />}
        {feature === 'liuren' && <LiurenPage />}
        {feature === 'xiaoliuren' && <XiaoPage />}
        {feature === 'tarot' && <TarotPage />}
        {feature === 'lenormand' && <LenoPage />}
        {feature === 'astro' && <AstroPage />}
        {feature === 'zheri' && <ZheriPage />}
        {feature === 'kline' && <KlinePage />}
      </Shell>
    </ProfileProvider>
  );
}
