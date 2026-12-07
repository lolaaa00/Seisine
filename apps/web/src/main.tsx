import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { config } from './state/wagmi';
import { ToastProvider } from './kit';
import { Layout } from './components/Layout';
import { Home } from './screens/Home';
import { NotFound } from './screens/NotFound';
import { Mine } from './screens/Mine';
import { NewHandover } from './screens/NewHandover';
import { HandoverHub } from './screens/HandoverHub';
import { Review } from './screens/Review';
import { Accept } from './screens/Accept';
import { Certificate } from './screens/Certificate';
import { Risks } from './screens/Risks';
import { Reviewer } from './screens/Reviewer';
import { Connect } from './screens/Connect';
import './styles/global.css';

const queryClient = new QueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="mine" element={<Mine />} />
              <Route path="new" element={<NewHandover />} />
              <Route path="connect" element={<Connect />} />
              <Route path="risks" element={<Risks />} />
              <Route path="h/:id" element={<HandoverHub />} />
              <Route path="h/:id/review" element={<Review />} />
              <Route path="h/:id/accept" element={<Accept />} />
              <Route path="r/:id" element={<Reviewer />} />
              <Route path="c/:id" element={<Certificate />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
        </ToastProvider>
      </QueryClientProvider>
    </WagmiProvider>
  </StrictMode>,
);
