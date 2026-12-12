import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { I18nProvider } from '../../i18n/I18nProvider';
import { en } from '../../i18n/en';

const submitEnquiry = vi.fn();
let failWith: unknown = null;
vi.mock('../../data/api', () => ({
  submitEnquiry: async (...a: unknown[]) => { if (failWith) throw failWith; return submitEnquiry(...a); },
}));
vi.mock('../../lib/firebase', () => ({ isConfigured: true }));

import Contact from './Contact';

const ui = () => render(<I18nProvider lang="en"><Contact /></I18nProvider>);

describe('Contact form', () => {
  beforeEach(() => { submitEnquiry.mockReset(); failWith = null; });

  it('shows validation errors and does not submit invalid input', async () => {
    ui();
    await userEvent.click(screen.getByRole('button', { name: en['contact.send'] }));
    expect(screen.getByText(en['err.mobile'])).toBeInTheDocument();
    expect(screen.getAllByText(en['err.required']).length).toBeGreaterThan(0);
    expect(submitEnquiry).not.toHaveBeenCalled();
  });

  it('submits valid input and shows a thank-you message', async () => {
    submitEnquiry.mockResolvedValue({ ok: true });
    ui();
    await userEvent.type(screen.getByLabelText(en['form.name']), 'Ramesh Kumar');
    await userEvent.type(screen.getByLabelText(en['form.mobile']), '9876543210');
    await userEvent.type(screen.getByLabelText(en['contact.message']), 'I want to sell 50 quintal wheat.');
    await userEvent.click(screen.getByRole('button', { name: en['contact.send'] }));
    await waitFor(() => expect(screen.getByText(en['contact.thanks'])).toBeInTheDocument());
    expect(submitEnquiry).toHaveBeenCalledWith(expect.objectContaining({ name: 'Ramesh Kumar', phone: '9876543210', website: '' }));
  });

  it('shows a readable error when the server rejects the enquiry', async () => {
    failWith = { code: 'functions/resource-exhausted', message: 'slow down' };
    ui();
    await userEvent.type(screen.getByLabelText(en['form.name']), 'Ramesh Kumar');
    await userEvent.type(screen.getByLabelText(en['form.mobile']), '9876543210');
    await userEvent.type(screen.getByLabelText(en['contact.message']), 'I want to sell 50 quintal wheat.');
    await userEvent.click(screen.getByRole('button', { name: en['contact.send'] }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(en['err.tooMany']));
  });
});
