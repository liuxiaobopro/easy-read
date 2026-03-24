chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "easy-read-options",
      title: "选项",
      contexts: ["action"]
    })
  })
})

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId === "easy-read-options") {
    chrome.runtime.openOptionsPage()
  }
})

export {}
