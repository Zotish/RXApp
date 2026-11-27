import { Component } from 'react';
import './ErrorBoundary.css';

/**
 * Catches render errors in a page so one broken screen never blanks the whole app.
 * Also recovers from stale lazy chunks after a deploy by offering a reload.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[veda] Page crashed:', error, info?.componentStack);
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    const bn = this.props.language === 'bn';
    return (
      <div className="error-boundary" role="alert">
        <h1>{bn ? 'কিছু একটা সমস্যা হয়েছে' : 'Something went wrong'}</h1>
        <p>
          {bn
            ? 'পেজটি লোড করা যায়নি। আবার চেষ্টা করুন। জরুরি অবস্থায় সরাসরি ৯৯৯-এ কল করুন।'
            : 'This page could not be shown. Please try again. In an emergency, call 999 directly.'}
        </p>
        <div className="error-boundary-actions">
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            {bn ? 'আবার লোড করুন' : 'Reload'}
          </button>
          <a className="btn btn-secondary" href="/">{bn ? 'হোমে ফিরুন' : 'Go home'}</a>
        </div>
      </div>
    );
  }
}
