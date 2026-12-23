import { createBrowserRouter } from 'react-router-dom'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Map from './pages/Map.jsx'
import LocationDetails from './pages/LocationDetails.jsx'
import Profile from './pages/Profile.jsx'
import ReportAccessibility from './pages/ReportAccessibility.jsx'
import Sync from './pages/Sync.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'
import AdminReports from './pages/AdminReports.jsx'
import AdminLocations from './pages/AdminLocations.jsx'
import AdminLocationDetail from './pages/AdminLocationDetail.jsx'
import AdminUsers from './pages/AdminUsers.jsx'
import MainLayout from './layouts/MainLayout.jsx'
import AdminRoute from './components/AdminRoute.jsx'
import PageTransition from './components/PageTransition.jsx'

const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      {
        index: true,
        element: <Home />,
      },
      {
        path: 'map',
        element: <Map />,
      },
      {
        path: 'locations/:id',
        element: <LocationDetails />,
      },
      {
        path: 'profile',
        element: <Profile />,
      },
      {
        path: 'report',
        element: <ReportAccessibility />,
      },
      {
        path: 'sync',
        element: <Sync />,
      },
      {
        path: 'admin',
        element: <AdminRoute />,
        children: [
          {
            index: true,
            element: <AdminDashboard />,
          },
          {
            path: 'reports',
            element: <AdminReports />,
          },
          {
            path: 'users',
            element: <AdminUsers />,
          },
          {
            path: 'locations',
            element: <AdminLocations />,
          },
          {
            path: 'locations/:id',
            element: <AdminLocationDetail />,
          },
        ],
      },
    ],
  },
  {
    path: '/login',
    element: (
      <PageTransition>
        <Login />
      </PageTransition>
    ),
  },
  {
    path: '/register',
    element: (
      <PageTransition>
        <Register />
      </PageTransition>
    ),
  },
])
export default router