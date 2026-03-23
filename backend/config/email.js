/**
 * Email utility — ReshamRachna
 * Uses Resend (HTTP API — works on Render free tier)
 * Set RESEND_API_KEY in Render env vars
 */
const { Resend } = require('resend');

function getResend() {
  return new Resend(process.env.RESEND_API_KEY);
}

async function sendVerificationEmail(toEmail, name, code) {
  console.log(`📧 Verification code for ${toEmail}: ${code}`);

  if (!process.env.RESEND_API_KEY) {
    console.log('⚠️  RESEND_API_KEY not set — email not sent');
    return { success: false };
  }

  try {
    const resend = getResend();
    const { data, error } = await resend.emails.send({
      from: 'ReshamRachna <onboarding@resend.dev>',
      to: toEmail,
      subject: 'Verify your ReshamRachna account',
      html: `
        <div style="max-width:520px;margin:40px auto;font-family:Georgia,serif;background:#fff;border:1px solid rgba(184,134,42,0.15)">
          <div style="background:#06050A;padding:28px 32px;text-align:center">
            <div style="font-size:22px;font-weight:700;color:#D4A853">ReshamRachna</div>
            <div style="font-size:9px;letter-spacing:.4em;text-transform:uppercase;color:rgba(212,168,83,0.4);margin-top:4px">Ethnic Wear</div>
          </div>
          <div style="padding:36px 32px;text-align:center">
            <h2 style="font-size:22px;font-weight:700;color:#1a1510;margin-bottom:10px">Verify your email</h2>
            <p style="font-size:14px;color:#8A7A60;line-height:1.8;margin-bottom:28px">
              Hello ${name},<br>Use the code below to verify your ReshamRachna account.
            </p>
            <div style="background:#FAF8F4;border:1px solid rgba(184,134,42,0.2);padding:24px;margin-bottom:24px">
              <div style="font-size:36px;font-weight:700;letter-spacing:.3em;color:#B8862A">${code}</div>
              <div style="font-size:11px;color:#8A7A60;margin-top:8px">Expires in 24 hours</div>
            </div>
            <p style="font-size:12px;color:#8A7A60">If you didn't create a ReshamRachna account, ignore this email.</p>
          </div>
          <div style="border-top:1px solid rgba(184,134,42,0.1);padding:18px;text-align:center;font-size:11px;color:#8A7A60">
            © 2026 ReshamRachna. Made with love in India.
          </div>
        </div>
      `,
    });

    if (error) {
      console.error(`❌ Resend error:`, error);
      return { success: false, reason: error.message };
    }

    console.log(`✅ Verification email sent to ${toEmail}`, data);
    return { success: true };
  } catch (err) {
    console.error(`❌ Email error:`, err.message);
    return { success: false, reason: err.message };
  }
}

async function sendOrderConfirmationEmail(toEmail, name, orderId, total) {
  console.log(`📧 Order confirmation for ${toEmail} — ${orderId}`);

  if (!process.env.RESEND_API_KEY) return { success: false };

  try {
    const resend = getResend();
    const { error } = await resend.emails.send({
      from: 'ReshamRachna <onboarding@resend.dev>',
      to: toEmail,
      subject: `Order Confirmed — ${orderId} | ReshamRachna`,
      html: `
        <div style="max-width:520px;margin:40px auto;font-family:Georgia,serif;background:#fff;border:1px solid rgba(184,134,42,0.15)">
          <div style="background:#06050A;padding:28px 32px;text-align:center">
            <div style="font-size:22px;font-weight:700;color:#D4A853">ReshamRachna</div>
          </div>
          <div style="padding:36px 32px;text-align:center">
            <div style="font-size:40px;color:#2E7D4F;margin-bottom:12px">✓</div>
            <h2 style="color:#1a1510;margin-bottom:10px">Order Confirmed!</h2>
            <p style="color:#8A7A60;line-height:1.8;margin-bottom:24px">
              Hello ${name},<br>Thank you for your order. It will be dispatched shortly.
            </p>
            <div style="background:#FAF8F4;border:1px solid rgba(184,134,42,0.2);padding:20px;margin-bottom:24px;text-align:left">
              <table style="width:100%;font-size:13px">
                <tr><td style="color:#8A7A60;padding:6px 0">Order ID</td><td style="font-weight:700;color:#1a1510;text-align:right">${orderId}</td></tr>
                <tr><td style="color:#8A7A60;padding:6px 0">Total</td><td style="font-weight:700;color:#B8862A;text-align:right">₹${Number(total).toLocaleString('en-IN')}</td></tr>
              </table>
            </div>
            <p style="font-size:12px;color:#8A7A60">Track your order at <a href="https://reshamrachna.onrender.com" style="color:#B8862A">reshamrachna.onrender.com</a></p>
          </div>
          <div style="border-top:1px solid rgba(184,134,42,0.1);padding:18px;text-align:center;font-size:11px;color:#8A7A60">
            Questions? <a href="mailto:sejalsharma5559@gmail.com" style="color:#B8862A">sejalsharma5559@gmail.com</a>
          </div>
        </div>
      `,
    });

    if (error) { console.error('❌ Order email error:', error); return { success: false }; }
    console.log(`✅ Order confirmation sent to ${toEmail}`);
    return { success: true };
  } catch (err) {
    console.error(`❌ Order email error:`, err.message);
    return { success: false };
  }
}

module.exports = { sendVerificationEmail, sendOrderConfirmationEmail };
