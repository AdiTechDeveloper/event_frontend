import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import PassView from '../../components/PassView';

/** Direct link to one pass, for example from an email. Shows the same screen as the dashboard. */
export default function AttendeeRegistration() {
  const { id } = useParams();

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-12">
      <Link to="/my" className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-500 hover:text-ink-900">
        <ArrowLeft className="h-4 w-4" /> All my passes
      </Link>
      <PassView registrationId={id} />
    </div>
  );
}
