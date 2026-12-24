import { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarX } from 'lucide-react';
import { adminApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { asItem } from '../../lib/normalize';
import { Button, Card, EmptyState, PageLoader } from '../../components/ui';

/** Loads the event once and shares it with every page of that event. */
export default function EventShell() {
  const { eventId } = useParams();
  const { can } = useAuth();
  const canManage = can('events.manage');

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!canManage) {
      setEvent({ id: Number(eventId), name: `Event #${eventId}` });
      setLoading(false);
      return;
    }

    try {
      const payload = await adminApi.event(eventId, { silent: true });
      setEvent(asItem(payload, 'event'));
    } catch {
      setEvent(null);
    } finally {
      setLoading(false);
    }
  }, [eventId, canManage]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  if (loading) return <PageLoader label="Opening event…" />;

  if (!event) {
    return (
      <Card>
        <EmptyState
          icon={CalendarX}
          title="This event could not be opened"
          text="It may have been deleted, or you may not have access to it."
          action={
            <Button as={Link} to="/admin" icon={ArrowLeft}>
              Back to events
            </Button>
          }
        />
      </Card>
    );
  }

  return <Outlet context={{ event, eventId: Number(eventId), reloadEvent: load }} />;
}

export function useEvent() {
  return useOutletContext();
}
