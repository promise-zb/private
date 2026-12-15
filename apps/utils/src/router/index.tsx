import { ArrowLeftOutlined } from '@ant-design/icons';
import { lazy } from 'react';
import { createBrowserRouter, Link, Navigate, Outlet, useLocation } from 'react-router-dom';

function UtilsShell() {
  const { pathname } = useLocation();
  const atList = pathname === '/utils/list' || pathname === '/utils' || pathname === '/utils/';
  return (
    <div className="utils-shell">
      {atList ? null : (
        <div className="utils-back-bar">
          <Link to="/utils/list">
            <ArrowLeftOutlined /> 返回工具列表
          </Link>
        </div>
      )}
      <div className="utils-shell__body">
        <Outlet />
      </div>
    </div>
  );
}

const UtilsList = lazy(() => import('@/pages/list'));
const StockCost = lazy(() => import('@/pages/stock-cost'));
const OpenApi = lazy(() => import('@/pages/openapi'));
const FloorArea = lazy(() => import('@local/floor-area/web'));
const Sign = lazy(() => import('@local/sign/web'));
const Cidr = lazy(() => import('@local/cidr/web'));
const SzMap = lazy(() => import('@local/sz-map/web'));

const router = [
  {
    path: '/utils',
    element: <UtilsShell />,
    children: [
      { index: true, element: <Navigate to="list" replace /> },
      { path: 'list', element: <UtilsList /> },
      { path: 'stock-cost', element: <StockCost /> },
      { path: 'openapi', element: <OpenApi /> },
      { path: 'floor-area', element: <FloorArea /> },
      { path: 'sign', element: <Sign /> },
      { path: 'cidr', element: <Cidr /> },
      { path: 'sz-map', element: <SzMap /> },
    ],
  },
];

export const routers = createBrowserRouter(router);
