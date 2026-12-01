'use client';

import { useState } from 'react';
import { CONTACT_EMAIL } from '../lib/seo';

export default function ContactForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('General Inquiry');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`[96 News HD - ${topic}] From ${name.trim() || 'Reader'}`)}&body=${encodeURIComponent(`Name: ${name.trim()}\nEmail: ${email.trim()}\nTopic: ${topic}\n\n${message.trim()}`)}`;

  function submit(event) {
    event.preventDefault();
    setSent(true);
    if (typeof window !== 'undefined') window.location.href = mailtoHref;
  }

  return (
    <form className="contact-form" onSubmit={submit}>
      {sent && (
        <div className="contact-status" role="status">
          <strong>Your message is ready to send.</strong>
          <span>
            If your email app did not open automatically,{' '}
            <a href={mailtoHref}>click here to email {CONTACT_EMAIL}</a>, call{' '}
            <a href="tel:+923008687435">0300-8687435</a>, or send it on{' '}
            <a href="https://wa.me/923138687435" target="_blank" rel="noopener noreferrer">WhatsApp (0313-8687435)</a>.
          </span>
        </div>
      )}
      <div className="contact-field">
        <label htmlFor="contact-name">Full name</label>
        <input id="contact-name" required maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="Your name" />
      </div>
      <div className="contact-field">
        <label htmlFor="contact-email">Email address</label>
        <input id="contact-email" type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
      </div>
      <div className="contact-field">
        <label htmlFor="contact-topic">Subject / Inquiry type</label>
        <select id="contact-topic" value={topic} onChange={e => setTopic(e.target.value)}>
          <option>General Inquiry</option>
          <option>News Tip / Press Release</option>
          <option>Article Correction Request</option>
          <option>Advertising / Partnerships</option>
          <option>Press Card / Membership Support</option>
        </select>
      </div>
      <div className="contact-field">
        <label htmlFor="contact-message">Message</label>
        <textarea id="contact-message" required rows={5} maxLength={2000} value={message} onChange={e => setMessage(e.target.value)} placeholder="Write your message, news tip, or article URL here..." />
      </div>
      <button type="submit" className="news-button">Send message</button>
    </form>
  );
}
