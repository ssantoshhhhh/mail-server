const express    = require('express');
const nodemailer = require('nodemailer');
const cors       = require('cors');
require('dotenv').config();

const app  = express();
const PORT = process.env.PORT || 5000;

/* ── Middleware ───────────────────────────────────────────── */
const corsOptions = {
  origin: function (origin, callback) {
    const allowed = [
      'http://localhost:5173',
      'http://localhost:4173',
    ];
    // Allow if no origin (curl, Postman), or matches allowed list, or is a Render/Vercel/Netlify domain
    if (
      !origin ||
      allowed.includes(origin) ||
      /\.onrender\.com$/.test(origin) ||
      /\.vercel\.app$/.test(origin) ||
      /\.netlify\.app$/.test(origin) ||
      origin === process.env.FRONTEND_URL
    ) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type'],
  credentials: false,
};
app.use(cors(corsOptions));
app.use(express.json());

/* ── Nodemailer transporter ───────────────────────────────── */
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,   // Gmail App Password (not your login password)
  },
});

/* Verify connection on startup */
transporter.verify((err) => {
  if (err) {
    console.error('❌  Mail transporter error:', err.message);
  } else {
    console.log('✅  Mail transporter ready');
  }
});

/* ── POST /api/contact ────────────────────────────────────── */
app.post('/api/contact', async (req, res) => {
  const { name, email, subject, message } = req.body;

  /* Basic validation */
  if (!name?.trim() || !email?.trim() || !subject?.trim() || !message?.trim()) {
    return res.status(400).json({ success: false, error: 'All fields are required.' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ success: false, error: 'Invalid email address.' });
  }

  /* Mail to Santosh */
  const toOwner = {
    from: `"Portfolio Contact" <${process.env.EMAIL_USER}>`,
    to:   process.env.EMAIL_USER,
    replyTo: email,
    subject: `[Portfolio] ${subject}`,
    html: `
      <div style="font-family:'Segoe UI',sans-serif;max-width:560px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden">
        <div style="background:#16a34a;padding:20px 28px">
          <h2 style="color:#fff;margin:0;font-size:18px">New Portfolio Message</h2>
        </div>
        <div style="padding:28px">
          <table style="width:100%;border-collapse:collapse">
            <tr><td style="padding:8px 0;color:#6b7280;font-size:13px;width:90px">From</td>
                <td style="padding:8px 0;color:#000;font-weight:600;font-size:13px">${name} &lt;${email}&gt;</td></tr>
            <tr><td style="padding:8px 0;color:#6b7280;font-size:13px">Subject</td>
                <td style="padding:8px 0;color:#000;font-size:13px">${subject}</td></tr>
          </table>
          <hr style="border:none;border-top:1px solid #f3f4f6;margin:16px 0"/>
          <p style="color:#374151;font-size:14px;line-height:1.7;white-space:pre-wrap;margin:0">${message}</p>
        </div>
        <div style="background:#f9fafb;padding:14px 28px;font-size:11px;color:#9ca3af">
          Sent via santosh.dev portfolio contact form
        </div>
      </div>
    `,
  };

  /* Auto-reply to sender */
  const toSender = {
    from: `"Santosh Seelaboina" <${process.env.EMAIL_USER}>`,
    to:   email,
    subject: `Got your message — I'll be in touch soon!`,
    html: `
      <div style="font-family:'Segoe UI',sans-serif;max-width:560px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden">
        <div style="background:#0d0d0d;padding:20px 28px;display:flex;align-items:center;gap:10px">
          <span style="color:#16a34a;font-size:18px;font-weight:700">&gt;</span>
          <span style="color:#fff;font-weight:700;font-size:16px">santosh<span style="color:#16a34a">.</span>dev</span>
        </div>
        <div style="padding:28px">
          <p style="font-size:15px;color:#000;font-weight:600;margin-bottom:8px">Hey ${name},</p>
          <p style="font-size:13px;color:#4b5563;line-height:1.75;margin-bottom:16px">
            Thanks for reaching out! I received your message about
            "<strong style="color:#000">${subject}</strong>" and will get back to you
            within 24 hours.
          </p>
          <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:6px;padding:16px;font-size:13px;color:#374151;line-height:1.6">
            <strong>Your message:</strong><br/><br/>
            <span style="white-space:pre-wrap">${message}</span>
          </div>
          <p style="font-size:13px;color:#6b7280;margin-top:20px">— Santosh Seelaboina</p>
        </div>
        <div style="background:#f9fafb;padding:14px 28px;font-size:11px;color:#9ca3af">
          santoshkumar90101s@gmail.com · Bhimavaram, Andhra Pradesh
        </div>
      </div>
    `,
  };

  try {
    await transporter.sendMail(toOwner);
    console.log(`✉️  Mail sent to owner from ${email}`);
    await transporter.sendMail(toSender);
    console.log(`✉️  Auto-reply sent to ${email}`);
    return res.status(200).json({ success: true, message: 'Message sent successfully!' });
  } catch (err) {
    console.error('❌  Mail send error:', err.code, err.message);
    return res.status(500).json({
      success: false,
      error: 'Failed to send message. Please try again.',
      detail: process.env.NODE_ENV === 'development' ? err.message : undefined,
    });
  }
});

/* ── Health check ─────────────────────────────────────────── */
app.get('/api/health', (_, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

app.listen(PORT, () => {
  console.log(`🚀  Server running on http://localhost:${PORT}`);
});
