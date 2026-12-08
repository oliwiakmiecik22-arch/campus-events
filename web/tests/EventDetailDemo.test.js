import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EventDetailView from '../src/views/EventDetailView.vue';
import { getCapabilities, getEvent, getRegistrations } from '../src/api/events.js';

vi.mock('../src/api/events.js', () => ({ getCapabilities: vi.fn(), getEvent: vi.fn(), getRegistrations: vi.fn() }));

describe('event detail in secure demo mode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCapabilities.mockResolvedValue({ publicAttendees: false, publicRegistrations: false });
    getEvent.mockResolvedValue({ id: 1, title: 'Sample event', location: 'Campus', startsAt: '2099-01-01T10:00:00Z', capacity: 10, registered: 0 });
  });

  it('shows the event without requesting attendee data or accepting registrations', async () => {
    const wrapper = mount(EventDetailView, { props: { id: '1' }, global: { stubs: { RouterLink: true, RegistrationForm: true } } });
    await flushPromises();
    expect(wrapper.text()).toContain('Sample event');
    expect(wrapper.text()).toContain('Participant lists are private');
    expect(wrapper.text()).toContain('Registration is disabled');
    expect(getRegistrations).not.toHaveBeenCalled();
    expect(wrapper.findComponent({ name: 'RegistrationForm' }).exists()).toBe(false);
  });
});
