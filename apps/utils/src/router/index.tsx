import { lazy } from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';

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
    element: <Outlet />,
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
