import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Clock, FileDown, Lock, MapPin, Navigation, Ticket, Wallet } from 'lucide-react';
import { publicApi } from '../../api/endpoints';
import { findQrToken } from '../../lib/normalize';
import { formatDateTime, mediaUrl, money } from '../../lib/format';
import { Button, Card, EmptyState, PageLoader, cx } from '../../components/ui';
import DynamicForm from '../../components/DynamicForm';
import MemberGate from '../../components/MemberGate';
import EventVisual from '../../components/EventVisual';
import { useEventBranding } from '../../layouts/PublicLayout';

/** "Sunday, 7 February 2027", or "7 – 8 February 2027" for an event over two or more days. No time. */
function eventDays(start, end) {
  if (!start) return 'To be announced';
  const options = { timeZone: 'Asia/Kolkata' };
  const startDate = new Date(start);
  const endDate = end ? new Date(end) : null;
  const sameDay =
    !endDate ||
    startDate.toLocaleDateString('en-IN', options) === endDate.toLocaleDateString('en-IN', options);

  if (sameDay) {
    return startDate.toLocaleDateString('en-IN', { ...options, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  const from = startDate.toLocaleDateString('en-IN', { ...options, day: 'numeric', month: 'long' });
  const to = endDate.toLocaleDateString('en-IN', { ...options, day: 'numeric', month: 'long', year: 'numeric' });
  return `${from} – ${to}`;
}

function InfoChip({ icon: Icon, label, children }) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ink-100">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">{label}</p>
        <div className="mt-0.5 text-sm font-semibold text-ink-900">{children}</div>
      </div>
    </div>
  );
}

export default function EventPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  // "Are you a member?" step: null until answered, then { member, name, prefill } or { member: false }
  const [memberCheck, setMemberCheck] = useState(null);
  const [visitor, setVisitor] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);

    publicApi
      .eventWithBranding(slug)
      .then((result) => {
        if (!active) return;
        setEvent(result.event?.id || result.event?.slug ? result.event : null);
        setFields(result.fields);
        setMemberCheck(result.memberCheck);
      })
      .catch(() => active && setNotFound(true))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [slug]);

  // Header, footer, colours and fonts follow this event
  useEventBranding(event);

  const submit = async (formData) => {
    setSubmitting(true);
    setServerErrors({});

    try {
      const payload = await publicApi.register(slug, formData);
      const token = findQrToken(payload);
      if (token) navigate(`/ticket/${token}`, { state: { justRegistered: true, event } });
    } catch (error) {
      setServerErrors(error.fieldErrors || {});
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <PageLoader label="Loading event…" />;

  if (notFound || !event) {
    return (
      <div className="mx-auto max-w-xl px-5 py-20">
        <Card>
          <EmptyState
            icon={CalendarDays}
            title="Event not found"
            text="This event may have ended or the link is incorrect."
            action={
              <Button as={Link} to="/" icon={ArrowLeft}>
                Back to events
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const open = event.registration_open !== false && fields.length > 0;
  const brochure = mediaUrl(event.brochure_url);
  const logo = mediaUrl(event.logo_url);
  const partnerLogo = mediaUrl(event.partner_logo_url);
  const banner = mediaUrl(event.banner_url);

  return (
    <div className="pb-16">
      {/* A banner image, when the event has one, stays short on phones so the form is not pushed down */}
      {banner && (
        <div className="h-36 w-full overflow-hidden sm:h-60 lg:h-80">
          <img src={banner} alt={event.name} className="h-full w-full object-cover" />
        </div>
      )}

      <div className="relative">
        {!banner && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] overflow-hidden sm:h-[560px]" aria-hidden="true">
            <EventVisual event={event} rounded="rounded-none" showInitials={false} variant="brand" />
            <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-canvas" />
          </div>
        )}

        {/*
          Phone: logo and name, then the form, then the details.
          Desktop: logo, name and details on the left, the form on the right.
        */}
        <div className="relative mx-auto grid max-w-6xl gap-6 px-5 pt-6 sm:px-8 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)] lg:grid-rows-[auto_1fr] lg:gap-x-14 lg:gap-y-8 lg:pt-16">
          {/* Logo and name */}
          <section className="text-center animate-slide-up lg:col-start-1 lg:row-start-1 lg:pt-2 lg:text-left">
            {/* Event logo, then the second logo (organiser) after a thin line */}
            {logo && (
              <div className="flex items-center justify-center gap-4 sm:gap-6 lg:justify-start">
                <img src={logo} alt={`${event.name} logo`} className="h-40 w-auto object-contain drop-shadow-sm sm:h-52 lg:h-64" />
                {partnerLogo && (
                  <>
                    <span className="h-24 w-px shrink-0 bg-ink-200 sm:h-32" />
                    <img src={partnerLogo} alt="Partner logo" className="h-24 w-auto object-contain sm:h-32 lg:h-36" />
                  </>
                )}
              </div>
            )}
            <h1 className={cx('font-display leading-tight text-ink-900', logo ? 'mt-3 text-2xl sm:text-4xl' : 'text-3xl sm:text-5xl')}>
              {event.name}
            </h1>
            {event.short_description && <p className="mx-auto mt-2 max-w-xl text-base text-ink-500 sm:text-lg lg:mx-0">{event.short_description}</p>}
          </section>

          {/* Registration form */}
          <section id="register" className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <div className="lg:sticky lg:top-32">
              <Card className="overflow-hidden">
                <div className="pastel-band px-5 py-5 text-center sm:px-8 sm:py-6">
                  <h2 className="font-display text-2xl text-ink-900 sm:text-3xl">Register</h2>
                  <p className="mt-1 text-sm text-ink-500">
                    {open ? 'Fill in your details. Your QR entry pass is created instantly.' : 'Registrations are not open right now.'}
                  </p>
                </div>

                <div className="p-5 sm:p-8">
                  {open && memberCheck?.enabled && !visitor ? (
                    <MemberGate
                      slug={slug}
                      question={memberCheck.question}
                      onMember={(found) => setVisitor({ member: true, ...found })}
                      onGuest={(info) => setVisitor({ member: false, ...info })}
                    />
                  ) : open ? (
                    <>
                      {visitor?.member && (
                        <div className="mb-6 rounded-2xl bg-emerald-50 px-4 py-4 text-sm text-emerald-800 ring-1 ring-emerald-100">
                          <p className="font-bold">Welcome, {visitor.name}!</p>
                          <p className="mt-0.5">Your details are filled in. Please check them and tap Register.</p>
                        </div>
                      )}
                      {visitor && !visitor.member && visitor.notice && (
                        <div className="mb-6 rounded-2xl bg-amber-50 px-4 py-4 text-sm text-amber-800 ring-1 ring-amber-100">{visitor.notice}</div>
                      )}
                    <DynamicForm
                      key={visitor ? `${visitor.member ? 'member' : 'guest'}-${visitor.mobile || ''}` : 'form'}
                      initialValues={visitor?.member ? visitor.prefill : visitor?.mobile ? { mobile: visitor.mobile } : {}}
                      hiddenKeys={visitor?.member ? memberCheck?.hide_fields || [] : []}
                      fixedValues={visitor?.member ? memberCheck?.answers || {} : {}}
                      readOnlyKeys={visitor?.member ? ['mobile'] : []}
                      fields={fields}
                      onSubmit={submit}
                      submitting={submitting}
                      serverErrors={serverErrors}
                      payment={
                        event.is_paid
                          ? {
                              fee: event.fee_amount,
                              upiId: event.payment_upi_id,
                              instructions: event.payment_instructions,
                              qrUrl: mediaUrl(event.payment_qr_url),
                              mode: event.payment_mode,
                            }
                          : null
                      }
                    />
                      {memberCheck?.enabled && visitor && (
                        <button
                          type="button"
                          onClick={() => {
                            setVisitor(null);
                            setServerErrors({});
                          }}
                          className="mx-auto mt-3 flex h-11 items-center px-4 text-sm font-semibold text-ink-500 hover:text-ink-800"
                        >
                          {visitor.member ? 'Not you? Start again' : 'Change my answer'}
                        </button>
                      )}
                    </>
                  ) : (
                    <EmptyState icon={Lock} className="py-8" title="Registrations are closed" text="This event is not accepting new registrations right now." />
                  )}
                </div>

                <div className="border-t border-ink-100 bg-ink-50/40 px-5 py-4 text-center sm:px-8">
                  <Link
                    to={`/my/login?event=${encodeURIComponent(event.slug)}`}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-ink-600 hover:text-brand-600"
                  >
                    <Ticket className="h-4 w-4 shrink-0" />
                    Already registered? See your pass
                  </Link>
                </div>
              </Card>
            </div>
          </section>

          {/* Event details */}
          <section className="space-y-6 lg:col-start-1 lg:row-start-2 lg:self-start">
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoChip icon={CalendarDays} label="Date">
                {eventDays(event.start_at, event.end_at)}
              </InfoChip>
              <InfoChip icon={MapPin} label="Venue">
                {event.venue_name || 'To be announced'}
                {event.venue_address && <p className="mt-0.5 font-normal text-ink-400">{event.venue_address}</p>}
              </InfoChip>
              {event.is_paid && (
                <InfoChip icon={Wallet} label="Entry fee">
                  {money(event.fee_amount)}
                </InfoChip>
              )}
              {event.registration_deadline && (
                <InfoChip icon={Clock} label="Register before">
                  {formatDateTime(event.registration_deadline)}
                </InfoChip>
              )}
            </div>

            {(event.map_url || brochure) && (
              <div className="flex flex-wrap gap-3">
                {event.map_url && (
                  <Button as="a" href={event.map_url} target="_blank" rel="noreferrer" variant="secondary" icon={Navigation}>
                    Get directions
                  </Button>
                )}
                {brochure && (
                  <Button as="a" href={brochure} target="_blank" rel="noreferrer" variant="secondary" icon={FileDown}>
                    Download brochure
                  </Button>
                )}
              </div>
            )}

            {event.description && (
              <Card className="p-6 sm:p-8">
                <p className="eyebrow mb-3">About the event</p>
                <div className="whitespace-pre-line text-[15px] leading-relaxed text-ink-600">{event.description}</div>
              </Card>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}