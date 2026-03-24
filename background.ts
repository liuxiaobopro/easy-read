chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "easy-read-options",
      title: "选项",
      contexts: ["action"]
    })
  })
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
})

void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId === "easy-read-options") {
    chrome.runtime.openOptionsPage()
  }
})

export {}
