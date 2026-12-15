import { Link, Navigate, Outlet } from 'react-router-dom';
import { pagePath } from '../../../catalog/seo';
import { useIndex } from '../../api';
import { LoadError, Loading } from '../../components/status';

export function PoetryShell() {
  return (
    <div className="poetry">
      <header className="site-header">
        <Link className="site-name" to="/poetry">
          诗文集
        </Link>
        <p className="site-note">宋词、宋诗已经检查完毕，其余各集还在核对</p>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}

export function PoetryHome() {
  const index = useIndex();
  const first = index.data?.collections.find((item) => item.review === 'checked') ?? index.data?.collections[0];
  if (index.loading) return <Loading label="正在读取文集" />;
  if (index.error || !first) return <LoadError message={index.error ?? '还没有文集'} />;
  return <Navigate to={pagePath(first.id)} replace />;
}
