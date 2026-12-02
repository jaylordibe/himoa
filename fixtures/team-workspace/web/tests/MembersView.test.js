import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/vue';
import { createTestingPinia } from '@pinia/testing';
import MembersView from '../src/views/MembersView.vue';

describe('MembersView', () => {
  it('offers a retry when members fail to load', async () => {
    render(MembersView, {
      global: { plugins: [createTestingPinia({ createSpy: vi.fn, initialState: { members: { error: 'request_failed' } } })] },
    });
    expect(screen.getByRole('alert').textContent).toContain('could not be loaded');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
