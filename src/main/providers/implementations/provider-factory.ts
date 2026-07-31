/**
 * Provider Factory.
 *
 * Creates provider instances based on provider name.
 * Registered with ProviderRegistry during bootstrap.
 */

import type { IProvider } from '../provider.interface';
import type { ProviderName, Capability } from '../../../shared/types/provider.types';
import { OpenAICompatibleProvider } from './openai-compatible.provider';
import { GeminiProvider } from './gemini.provider';
import { OmniRouteProvider } from './omniroute.provider';

/** Provider registration descriptor */
interface ProviderDescriptor {
  name: ProviderName;
  displayName: string;
  factory: () => IProvider;
  capabilities: Capability[];
}

/**
 * Get all available provider descriptors.
 * Each descriptor contains the provider name, display name,
 * factory function, and default capabilities.
 */
export function getProviderDescriptors(): ProviderDescriptor[] {
  return [
    {
      name: 'openai-compatible',
      displayName: 'OpenAI-Compatible',
      factory: () => new OpenAICompatibleProvider(),
      capabilities: [
        'streaming',
        'vision',
        'json-mode',
        'structured-output',
        'tools',
        'long-context',
      ],
    },
    {
      name: 'gemini',
      displayName: 'Google Gemini',
      factory: () => new GeminiProvider(),
      capabilities: ['streaming', 'vision', 'structured-output', 'long-context', 'tools'],
    },
    {
      name: 'omniroute',
      displayName: 'OmniRoute',
      factory: () => new OmniRouteProvider(),
      capabilities: [
        'streaming',
        'vision',
        'json-mode',
        'structured-output',
        'tools',
        'long-context',
      ],
    },
  ];
}
