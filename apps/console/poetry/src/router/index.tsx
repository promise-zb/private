import { LibraryPage } from '@/pages/library';
import { DetailPage } from '@/pages/detail';
import { PoetryHome, PoetryShell } from '@/pages/shell';
import { createBrowserRouter } from 'react-router-dom';

const router = [
  {
    path: '/poetry',
    element: <PoetryShell />,
    children: [
      { index: true, element: <PoetryHome /> },
      { path: ':collectionId', element: <LibraryPage /> },
      { path: ':collectionId/:pieceId', element: <DetailPage /> },
    ],
  },
];

export const routers = createBrowserRouter(router);
