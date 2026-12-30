import { BrowserRouter } from 'react-router-dom';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAttendee, RequirePermission, RequireStaff, RequireSuperAdmin } from './components/Guards';
import PublicLayout from './layouts/PublicLayout';
import AdminLayout from './layouts/AdminLayout';

import EventsList from './pages/public/EventsList';
import EventPage from './pages/public/EventPage';
import TicketPage from './pages/public/TicketPage';
import NotFound from './pages/NotFound';

import AttendeeLogin from './pages/attendee/AttendeeLogin';
import AttendeeDashboard from './pages/attendee/AttendeeDashboard';
import AttendeeRegistration from './pages/attendee/AttendeeRegistration';

import StaffLogin from './pages/admin/StaffLogin';
import AdminEvents from './pages/admin/AdminEvents';
import EventShell from './pages/admin/EventShell';
import EventOverview from './pages/admin/EventOverview';
import EventForm from './pages/admin/EventForm';
import Registrations from './pages/admin/Registrations';
import Payments from './pages/admin/Payments';
import Checkpoints from './pages/admin/Checkpoints';
import Scans from './pages/admin/Scans';
import FormBuilder from './pages/admin/FormBuilder';
import Certificate from './pages/admin/Certificate';
import Team from './pages/admin/Team';
import Branding from './pages/admin/Branding';
import Members from './pages/admin/Members';

import Scanner from './pages/scanner/Scanner';

// While set, the public home page and event list send visitors to this page instead
const HOME_REDIRECT = import.meta.env.VITE_HOME_REDIRECT;

export default function App() {
  return (
    <Routes>
      {/* Public site and attendee portal */}
      <Route element={<PublicLayout />}>
        {/* <Route index element={<EventsList />} /> */}
        <Route index element={HOME_REDIRECT ? <Navigate to={HOME_REDIRECT} replace /> : <EventsList />} />
        <Route path="events" element={HOME_REDIRECT ? <Navigate to={HOME_REDIRECT} replace /> : <EventsList />} />
        <Route path="events/:slug" element={<EventPage />} />
        <Route path="ticket/:token" element={<TicketPage />} />
        <Route path="my/login" element={<AttendeeLogin />} />
        <Route
          path="my"
          element={
            <RequireAttendee>
              <AttendeeDashboard />
            </RequireAttendee>
          }
        />
        <Route
          path="my/registrations/:id"
          element={
            <RequireAttendee>
              <AttendeeRegistration />
            </RequireAttendee>
          }
        />
      </Route>

      {/* Staff login and scanner */}
      <Route path="admin/login" element={<StaffLogin />} />
      <Route
        path="scanner"
        element={
          <RequireStaff>
            <Scanner />
          </RequireStaff>
        }
      />

      {/* Admin panel */}
      <Route
        path="admin"
        element={
          <RequireStaff>
            <AdminLayout />
          </RequireStaff>
        }
      >
        <Route index element={<AdminEvents />} />
        <Route
          path="events/new"
          element={
            <RequireSuperAdmin>
              <EventForm mode="create" />
            </RequireSuperAdmin>
          }
        />
        <Route
          path="team"
          element={
            <RequirePermission permission="staff.manage">
              <Team kind="staff" />
            </RequirePermission>
          }
        />
        <Route
          path="admins"
          element={
            <RequireSuperAdmin>
              <Team kind="admin" />
            </RequireSuperAdmin>
          }
        />

        <Route path="events/:eventId" element={<EventShell />}>
          <Route index element={<EventOverview />} />
          <Route
            path="registrations"
            element={
              <RequirePermission permission="registrations.view">
                <Registrations />
              </RequirePermission>
            }
          />
          <Route
            path="payments"
            element={
              <RequirePermission permission="payments.verify">
                <Payments />
              </RequirePermission>
            }
          />
          <Route
            path="checkpoints"
            element={
              <RequirePermission permission="checkpoints.manage">
                <Checkpoints />
              </RequirePermission>
            }
          />

          <Route
            path="scans"
            element={
              <RequirePermission permission="dashboard.view">
                <Scans />
              </RequirePermission>
            }
          />
          <Route
            path="form"
            element={
              <RequirePermission permission="events.manage">
                <FormBuilder />
              </RequirePermission>
            }
          />
          <Route
            path="certificate"
            element={
              <RequirePermission permission="certificates.manage">
                <Certificate />
              </RequirePermission>
            }
          />
          <Route
            path="members"
            element={
              <RequirePermission permission="events.manage">
                <Members />
              </RequirePermission>
            }
          />
          <Route
            path="branding"
            element={
              <RequirePermission permission="events.manage">
                <Branding />
              </RequirePermission>
            }
          />
          <Route
            path="settings"
            element={
              <RequirePermission permission="events.manage">
                <EventForm mode="edit" />
              </RequirePermission>
            }
          />
        </Route>
      </Route>

      <Route path="home" element={<Navigate to="/" replace />} />
      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
