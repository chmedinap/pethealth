const TABS = ['checkups', 'exams', 'vaccines', 'parasites', 'weight', 'observations', 'expenses', 'timeline']

// ?tab= comes from the URL: anything unknown falls back to the first tab
export const profileTab = value => (TABS.includes(value) ? value : 'checkups')
