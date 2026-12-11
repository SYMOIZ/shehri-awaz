/** Email content for every workflow event. English first, with a short Urdu line for citizens. */
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function layout(title, lines, c, cta) {
  const rows = lines.map((l) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.5;color:#17332f">${esc(l)}</p>`).join('');
  const link = process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, '')}${cta?.path || ''}` : '';
  const button = link && cta ? `<p style="margin:20px 0 0"><a href="${esc(link)}" style="background:#0f766e;color:#fff;text-decoration:none;padding:11px 18px;border-radius:10px;font-weight:700;font-size:14px">${esc(cta.label)}</a></p>` : '';
  const html = `<div style="background:#f2f5f4;padding:24px;font-family:Arial,Helvetica,sans-serif"><div style="max-width:520px;margin:auto;background:#fff;border-radius:14px;overflow:hidden"><div style="background:#0d1b1a;color:#5eead4;padding:16px 22px;font-weight:800;font-size:18px">Shehri Awaz <span style="color:#fff;font-weight:500">· شہری آواز</span></div><div style="padding:22px"><h2 style="margin:0 0 14px;font-size:18px;color:#0f1f1d">${esc(title)}</h2>${rows}${c ? `<table style="margin-top:8px;font-size:13px;color:#5b6e6b"><tr><td style="padding-right:12px">Complaint ID</td><td><b style="color:#0f1f1d">${esc(c.id)}</b></td></tr><tr><td>Issue</td><td>${esc(c.title)} · ${esc(c.area)}</td></tr><tr><td>Department</td><td>${esc(c.dept)}</td></tr><tr><td>Status</td><td>${esc(c.status)}</td></tr></table>` : ''}${button}</div></div></div>`;
  const text = [title, '', ...lines, ...(c ? ['', `Complaint ID: ${c.id}`, `Issue: ${c.title} - ${c.area}`, `Department: ${c.dept}`, `Status: ${c.status}`] : []), ...(link && cta ? ['', `${cta.label}: ${link}`] : [])].join('\n');
  return { html, text };
}

export function buildEmail(event, ctx) {
  const { c, user, actor, note } = ctx;
  const name = user?.name || 'there';
  const out = (subject, title, lines, cta) => ({ subject, ...layout(title, lines, c, cta) });
  switch (event) {
    case 'registered':
      return out('Welcome to Shehri Awaz', `Welcome, ${name}`, ['Your account is ready. Report a civic problem in three taps: photo, location and category (AI suggests the category for you).', 'شہری آواز میں خوش آمدید۔ آپ کا اکاؤنٹ تیار ہے۔'], { label: 'Open the app', path: '/' });
    case 'submitted':
      return out(`Complaint ${c.id} received`, 'We have received your complaint', [`Hello ${name}, your report was received and routed to ${c.dept}${c.ai?.source === 'gemini' ? ' by our AI triage' : ''}.`, `Keep your tracking ID: ${c.id}.`, 'آپ کی شکایت موصول ہو گئی ہے۔ ٹریکنگ آئی ڈی محفوظ رکھیں۔'], { label: 'Track your complaint', path: '/' });
    case 'submitted-staff':
      return out(`New complaint ${c.id} for ${c.dept}`, 'New complaint to review', [`${c.title} at ${c.area}.`, c.ai ? `AI suggestion: ${c.ai.category} (${Math.round((c.ai.confidence || 0) * 100)}% confidence). ${c.ai.summary}` : 'No AI suggestion was recorded.', 'Please review it and assign an employee.'], { label: 'Open staff portal', path: '/staff/' });
    case 'assigned':
      return out(`Complaint ${c.id} assigned to ${c.assignee}`, 'Your complaint has an owner', [`${c.assignee} from ${c.dept} has been assigned to your complaint.`, note ? `Note from the manager: ${note}` : 'You will be notified when the work is done.', 'آپ کی شکایت ایک اہلکار کو سونپ دی گئی ہے۔'], { label: 'Track your complaint', path: '/' });
    case 'assigned-staff':
      return out(`New assignment: ${c.id}`, `You have been assigned a complaint`, [`${c.title} at ${c.area}.`, note ? `Manager's instructions: ${note}` : 'Please visit the site, fix the problem and submit your resolution with an after photo.', `Assigned by ${actor?.name || 'your manager'}.`], { label: 'Open staff portal', path: '/staff/' });
    case 'resolved':
      return out(`Is it really fixed? Complaint ${c.id}`, 'Your complaint was marked resolved', [`${c.dept} says the problem is fixed${c.resolution?.note ? `: ${c.resolution.note}` : '.'}`, 'Please check the after photo and confirm. If it is still not fixed, tell us and we will reopen and escalate it.', 'براہ کرم تصدیق کریں کہ مسئلہ واقعی حل ہوا ہے۔'], { label: 'Confirm or reject', path: '/' });
    case 'resolved-staff':
      return out(`Resolution submitted: ${c.id}`, 'Resolution submitted for review', [`${actor?.name || 'An employee'} marked ${c.id} as done.`, c.resolution?.note ? `Resolution note: ${c.resolution.note}` : '', 'The citizen has been asked to confirm.'].filter(Boolean), { label: 'Open staff portal', path: '/staff/' });
    case 'rejected':
      return out(`Resolution rejected: ${c.id}`, 'The citizen says it is not fixed', [`The resident rejected the resolution of ${c.id}. The complaint has been reopened and needs a manager's attention.`, 'Please reassign it and make sure the problem is actually fixed.'], { label: 'Open staff portal', path: '/staff/' });
    case 'reopened':
      return out(`Complaint ${c.id} reopened`, 'We have reopened your complaint', [`Sorry the problem was not fixed, ${name}. Your complaint has been reopened and escalated to the ${c.dept} manager.`, 'آپ کی شکایت دوبارہ کھول دی گئی ہے اور اعلیٰ افسر کو بھیج دی گئی ہے۔'], { label: 'Track your complaint', path: '/' });
    case 'closed':
      return out(`Complaint ${c.id} closed`, 'Thank you for confirming', [`You confirmed that the problem is fixed, so ${c.id} is now closed.`, 'Thank you for helping improve your neighbourhood.', 'تصدیق کا شکریہ۔ شکایت بند کر دی گئی۔'], { label: 'Open the app', path: '/' });
    case 'closed-staff':
      return out(`Complaint ${c.id} closed by the citizen`, 'Complaint finally closed', [`The resident confirmed that ${c.id} (${c.title}, ${c.area}) is fixed.`, `Handled by ${c.assignee} in ${c.dept}.`], { label: 'Open staff portal', path: '/staff/' });
    case 'returned':
      return out(`Work returned: ${c.id}`, 'Your manager sent this complaint back', [`${actor?.name || 'Your manager'} reviewed your resolution and sent it back.`, note ? `Reason: ${note}` : 'Please complete the work and resubmit.'], { label: 'Open staff portal', path: '/staff/' });
    default:
      return out(`Update on ${c?.id || 'your complaint'}`, 'Update', [note || 'There is an update.']);
  }
}
