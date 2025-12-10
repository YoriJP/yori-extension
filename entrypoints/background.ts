import { refreshModelCache } from '@/lib/ai/providers';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener((details) => {
    browser.contextMenus.create({
      id: 'translate-selection',
      title: 'Translate with Yori',
      contexts: ['selection'],
    });
    
    browser.contextMenus.create({
      id: 'summarize-page',
      title: 'Summarize this page with Yori',
      contexts: ['page'],
    });
    
    // Seed the model cache (try network, fallback to bundled)
    refreshModelCache(true).catch((err) => {
      console.error('Failed to seed model cache:', err);
    });

    // Open options page on first install for onboarding
    if (details.reason === 'install') {
      browser.runtime.openOptionsPage();
    }
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'translate-selection' && tab?.id) {
      browser.tabs.sendMessage(tab.id, {
        type: 'translate-selection',
        text: info.selectionText,
      });
    }
    
    if (info.menuItemId === 'summarize-page' && tab?.id) {
      browser.tabs.sendMessage(tab.id, {
        type: 'summarize-page',
      });
    }
  });

  browser.commands.onCommand.addListener((command) => {
    if (command === 'translate-selection') {
      browser.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
        if (tabs[0]?.id) {
          browser.tabs.sendMessage(tabs[0].id, { type: 'translate-selection' });
        }
      });
    }
  });

  browser.runtime.onMessage.addListener((message) => {
    if (message.type === 'open-options-page') {
      browser.runtime.openOptionsPage();
    }
  });
});
