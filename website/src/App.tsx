import { lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { I18nProvider } from './i18n/I18nProvider';
import { AuthProvider } from './auth/AuthProvider';
import { ToastProvider } from './components/Toast';
import { PublicLayout, AppLayout } from './components/Layouts';
import { PageLoader } from './components/ui';
import { RequireRole, RequireUser } from './auth/guards';
import { Seo } from './components/Seo';
import Home from './pages/public/Home';
import HowItWorks from './pages/public/HowItWorks';
import About from './pages/public/About';
import Contact from './pages/public/Contact';
import { Privacy, Terms } from './pages/public/Legal';
import NotFound from './pages/public/NotFound';

const MandiBhav = lazy(() => import('./pages/public/MandiBhav'));
const Login = lazy(() => import('./pages/public/Login'));
const Onboarding = lazy(() => import('./pages/app/Onboarding'));
const Dashboard = lazy(() => import('./pages/app/Dashboard'));
const ProducePage = lazy(() => import('./pages/app/Produce'));
const Nearby = lazy(() => import('./pages/app/Nearby'));
const CreatePool = lazy(() => import('./pages/app/CreatePool'));
const Lots = lazy(() => import('./pages/app/Lots'));
const LotDetail = lazy(() => import('./pages/app/LotDetail'));
const Requirements = lazy(() => import('./pages/app/Requirements'));
const Settlements = lazy(() => import('./pages/app/Settlements'));
const ExportCompare = lazy(() => import('./pages/app/ExportCompare'));
const Notifications = lazy(() => import('./pages/app/Notifications'));
const Profile = lazy(() => import('./pages/app/Profile'));
const AdminOverview = lazy(() => import('./pages/admin/Overview'));
const AdminLots = lazy(() => import('./pages/admin/AdminLots'));
const AdminProduce = lazy(() => import('./pages/admin/AdminProduce'));
const AdminPartners = lazy(() => import('./pages/admin/AdminPartners'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminFees = lazy(() => import('./pages/admin/AdminFees'));
const AdminExportPrices = lazy(() => import('./pages/admin/AdminExportPrices'));
const AdminMandi = lazy(() => import('./pages/admin/AdminMandi'));
const AdminEnquiries = lazy(() => import('./pages/admin/AdminEnquiries'));

const S = ({ children }: { children: ReactNode }) => <Suspense fallback={<PageLoader />}>{children}</Suspense>;
const Private = ({ children }: { children: ReactNode }) => <RequireUser><AppLayout><S>{children}</S></AppLayout></RequireUser>;
const Admin = ({ children, agent }: { children: ReactNode; agent?: boolean }) =>
  <Private><RequireRole roles={agent ? ['admin', 'agent'] : ['admin']}>{children}</RequireRole></Private>;
const Trader = ({ children }: { children: ReactNode }) => <RequireRole roles={['buyer', 'exporter', 'admin']}>{children}</RequireRole>;
const Farmer = ({ children }: { children: ReactNode }) => <RequireRole roles={['farmer', 'admin']}>{children}</RequireRole>;

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/mandi-bhav" element={<S><MandiBhav /></S>} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/login" element={<S><Login /></S>} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/app/onboarding" element={<RequireUser allowUnregistered><S><Onboarding /></S></RequireUser>} />
      <Route path="/app" element={<Private><Dashboard /></Private>} />
      <Route path="/app/produce" element={<Private><Farmer><ProducePage /></Farmer></Private>} />
      <Route path="/app/nearby" element={<Private><Nearby /></Private>} />
      <Route path="/app/pools/new" element={<Private><Farmer><CreatePool /></Farmer></Private>} />
      <Route path="/app/lots" element={<Private><Lots /></Private>} />
      <Route path="/app/lots/:id" element={<Private><LotDetail /></Private>} />
      <Route path="/app/requirements" element={<Private><Requirements /></Private>} />
      <Route path="/app/settlements" element={<Private><Settlements /></Private>} />
      <Route path="/app/export" element={<Private><Trader><ExportCompare /></Trader></Private>} />
      <Route path="/app/mandi" element={<Private><MandiBhav embedded /></Private>} />
      <Route path="/app/notifications" element={<Private><Notifications /></Private>} />
      <Route path="/app/profile" element={<Private><Profile /></Private>} />
      <Route path="/admin" element={<Admin><AdminOverview /></Admin>} />
      <Route path="/admin/lots" element={<Admin><AdminLots /></Admin>} />
      <Route path="/admin/produce" element={<Admin agent><AdminProduce /></Admin>} />
      <Route path="/admin/partners" element={<Admin><AdminPartners /></Admin>} />
      <Route path="/admin/users" element={<Admin><AdminUsers /></Admin>} />
      <Route path="/admin/fees" element={<Admin><AdminFees /></Admin>} />
      <Route path="/admin/export-prices" element={<Admin><AdminExportPrices /></Admin>} />
      <Route path="/admin/mandi" element={<Admin><AdminMandi /></Admin>} />
      <Route path="/admin/enquiries" element={<Admin><AdminEnquiries /></Admin>} />
    </Routes>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <ToastProvider>
          <Seo />
          <AppRoutes />
        </ToastProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
