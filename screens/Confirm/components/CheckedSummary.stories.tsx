import type { Meta, StoryObj } from '@storybook/react-native';

import CheckedSummary from './CheckedSummary';
import { withAppContext } from '../../../.storybook/storyDecorators';

const meta: Meta<typeof CheckedSummary> = {
  title: 'Send/What was checked',
  tags: ['static'],
  component: CheckedSummary,
  decorators: [withAppContext()],
};

export default meta;
type Story = StoryObj<typeof CheckedSummary>;

export const TypedNameOverNym: Story = {
  args: {
    summary: {
      name: 'aaron.zec',
      source: 'typed',
      route: 'nym',
      answer: { kind: 'fresh' },
      pin: 'same',
    },
  },
};

export const ContactCachedAnswer: Story = {
  args: {
    summary: {
      name: 'maria.zec',
      source: 'contact',
      route: 'clearnet',
      answer: { kind: 'minutes', n: 4 },
      pin: 'changed',
    },
  },
};

export const RequestLabelMismatch: Story = {
  args: {
    summary: {
      name: 'aaron.zec',
      source: 'request',
      route: 'clearnet',
      answer: { kind: 'fresh' },
      label: 'mismatch',
    },
  },
};

export const RequestLabelNotAsked: Story = {
  args: {
    summary: {
      name: 'aaron.zec',
      source: 'request',
      route: 'not-asked',
      answer: { kind: 'none' },
      label: 'unchecked',
    },
  },
};
