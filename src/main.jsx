import React from 'react';
import ReactDOM from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App';
import './index.css';

// The page shown after paying has the Stripe session id in its address, and that id can show the
// licence key again. Never send it to analytics.
function withoutPurchaseId(event) {
  return { ...event, url: event.url.split('?session_id=')[0] };
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <Analytics beforeSend={withoutPurchaseId} />
  </React.StrictMode>
);
