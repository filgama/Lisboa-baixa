export const URLS = import.meta.glob<string>('../../assets/materia/*.webp', { query: '?url', import: 'default', eager: true });
