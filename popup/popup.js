const PAGE1 = 'https://vneid3a.dancuquocgia.gov.vn/cskv-ct/cau-truc-du-lieu/danh-sach-cau-truc-du-lieu';
document.getElementById('openReal').addEventListener('click', () => { chrome.tabs.create({ url: PAGE1 }); window.close(); });
