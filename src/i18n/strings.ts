import type { Locale } from '@/core/types';

export interface CopyDictionary {
  brandName: string;
  brandSub: string;
  navBooth: string;
  navTimeline: string;
  navDecal: string;
  navSupport: string;
  heroTitleLine1: string;
  heroTitleLine2: string;
  heroDesc: string;
  heroCtaPrimary: string;
  heroCtaCheckIn: string;
  heroCtaUpload: string;
  heroTrustNote: string;
  showcaseTitle: string;
  showcaseDesc: string;
  checkinSectionTitle: string;
  checkinSectionDesc: string;
  checkinQuickLaunch: string;
  privacyTitle: string;
  privacyDesc: string;
  decalSectionTitle: string;
  decalSectionDesc: string;
  decalSectionCta: string;
  footerLine: string;
  booth: {
    startShoot: string;
    cancel: string;
    retakeSlot: string;
    switchCamera: string;
    mirrorOn: string;
    mirrorOff: string;
    ringLight: string;
    layout: string;
    filter: string;
    checkIn: string;
    timer: string;
    instant: string;
    pickBestOn: string;
    pickBestOff: string;
    demoMode: string;
    uploadMode: string;
    retryCamera: string;
    soundOn: string;
    soundOff: string;
    pausedTab: string;
    uploadAction: string;
    backHome: string;
    cameraConnecting: string;
    cameraErrorTitle: string;
  };
  select: {
    title: string;
    subtitle: string;
    confirm: string;
    backCapture: string;
    moveLeft: string;
    moveRight: string;
    retake: string;
  };
  studio: {
    tabFrame: string;
    tabCheckIn: string;
    tabColor: string;
    tabDecor: string;
    tabExport: string;
    undo: string;
    redo: string;
    saveGallery: string;
    savedToast: string;
    newSession: string;
    retakeAnySlot: string;
    captionLabel: string;
    dateStamp: string;
    logoMark: string;
    customPngFrame: string;
    clearCustomFrame: string;
    mirrorExportSame: string;
    mirrorExportTrue: string;
    addText: string;
    brushMode: string;
    clearBrush: string;
    undoBrush: string;
    deleteSelected: string;
    exportingLabel: string;
    cancelExport: string;
    checkInToggle: string;
    checkInName: string;
    checkInPlace: string;
    checkInNote: string;
    checkInCustom: string;
    checkInEnergy: string;
    checkInStyle: string;
    checkInSaveLog: string;
    checkInSavedLog: string;
  };
  exportDone: {
    title: string;
    downloadNow: string;
    shareNow: string;
    editMore: string;
    shootAgain: string;
    inAppHint: string;
  };
  donate: {
    heading: string;
    sincereBody: string;
    sincereFootnote: string;
    customAmountPlaceholder: string;
    freeAmountOption: string;
    notePlaceholder: string;
    copyAccount: string;
    copied: string;
    bankLabel: string;
    accountLabel: string;
    holderLabel: string;
    noteLabel: string;
    dismissLater: string;
    reopenCard: string;
    hostConfigBtn: string;
    hostConfigTitle: string;
    hostConfigSave: string;
    scanHint: string;
  };
  timeline: {
    title: string;
    tabCheckIn: string;
    tabGallery: string;
    workDuration: string;
    hangoutDuration: string;
    streak: string;
    daysUnit: string;
    emptyCheckIn: string;
    emptyGallery: string;
    buildDayStrip: string;
    selectedCount: string;
    wipeAll: string;
    wipeConfirm: string;
    openSession: string;
    deleteItem: string;
    allFilter: string;
  };
  decal: {
    title: string;
    subtitle: string;
    urlLabel: string;
    headlineLabel: string;
    sublineLabel: string;
    driverTagLabel: string;
    downloadBtn: string;
  };
}

export const COPY: Record<Locale, CopyDictionary> = {
  vi: {
    brandName: 'XE ÔM PTB',
    brandSub: 'KROMA STUDIO',
    navBooth: 'Buồng chụp',
    navTimeline: 'Nhật ký',
    navDecal: 'Decal tài xế',
    navSupport: 'Ủng hộ',
    heroTitleLine1: 'Chụp 4-cut chuẩn studio,',
    heroTitleLine2: 'chấm công ngay sau lưng anh tài.',
    heroDesc:
      'Quét QR trên điện thoại là chụp ngay bằng một tay — không cần tải app, không đăng nhập, ảnh 300 DPI ở lại 100% trên máy bạn.',
    heroCtaPrimary: 'Vào buồng chụp ngay',
    heroCtaCheckIn: 'Chụp Chấm Công',
    heroCtaUpload: 'Ghép ảnh từ máy',
    heroTrustNote: 'Miễn phí 100% · Chạy offline · Không gửi ảnh lên máy chủ',
    showcaseTitle: '4 chất màu studio & khung đường phố Việt Nam',
    showcaseDesc:
      'Từ dải ảnh phản quang Xe Ôm Hi-Vis, thẻ chấm công tan ca đến tông màu trong trẻo Harufilm và đen trắng Photoism — chọn một mẫu để mở buồng chụp sẵn cấu hình.',
    checkinSectionTitle: 'Chấm công đời thường — từ lúc vô làm đến khi đi chơi về',
    checkinSectionDesc:
      'Ghi dấu từng khoảnh khắc trong ngày với con dấu giờ thực chính xác đến từng giây, tự tính tổng giờ làm / giờ đi chơi, và ghép 4 khoảnh khắc thành một dải ảnh "Một ngày của tôi".',
    checkinQuickLaunch: 'Chấm trạng thái này ngay',
    privacyTitle: 'Thiết kế cho điện thoại di động & quyền riêng tư tuyệt đối',
    privacyDesc:
      'Toàn bộ bộ lọc WebGL2, ghép ảnh 300 DPI, bản in 4×6 PDF, GIF động và Video Live Moment đều xử lý trực tiếp ngay trong trình duyệt. Mất sóng hầm xe hay thang máy vẫn chụp và lưu ảnh bình thường.',
    decalSectionTitle: 'Tạo Decal QR dán lưng áo anh tài xế',
    decalSectionDesc:
      'Bạn muốn dán quảng bá sau lưng áo khoác xe ôm công nghệ? Xuất sẵn file decal chuẩn in 300 DPI tương phản cao, quét mượt ngay cả khi dừng đèn đỏ.',
    decalSectionCta: 'Mở trình tạo Decal QR',
    footerLine: 'XE ÔM PTB · KROMA STUDIO — Dự án photobooth miễn phí, 100% xử lý trên thiết bị người dùng.',
    booth: {
      startShoot: 'Chụp ngay',
      cancel: 'Hủy',
      retakeSlot: 'Chụp lại ô',
      switchCamera: 'Đổi cam',
      mirrorOn: 'Gương: Bật',
      mirrorOff: 'Gương: Tắt',
      ringLight: 'Đèn mặt',
      layout: 'Khung bố cục',
      filter: 'Chất màu',
      checkIn: 'Chấm công',
      timer: 'Hẹn giờ',
      instant: 'Chụp liền',
      pickBestOn: 'Chụp dư chọn đẹp',
      pickBestOff: 'Chụp vừa đủ',
      demoMode: 'Dùng Studio Demo',
      uploadMode: 'Tải ảnh từ máy',
      retryCamera: 'Thử bật lại Camera',
      soundOn: 'Âm thanh: Bật',
      soundOff: 'Âm thanh: Tắt',
      pausedTab: 'Đã tạm dừng đếm ngược vì bạn rời tab',
      uploadAction: 'Chọn ảnh từ thư viện',
      backHome: 'Trang chủ',
      cameraConnecting: 'Đang kết nối ống kính...',
      cameraErrorTitle: 'Chưa mở được Camera',
    },
    select: {
      title: 'Chọn những tấm ưng ý nhất',
      subtitle: 'Chạm để chọn hoặc đổi thứ tự khung trước khi trang trí',
      confirm: 'Tiếp tục trang trí',
      backCapture: 'Chụp lại tất cả',
      moveLeft: 'Lên trước',
      moveRight: 'Ra sau',
      retake: 'Chụp lại',
    },
    studio: {
      tabFrame: 'Khung',
      tabCheckIn: 'Chấm công',
      tabColor: 'Màu & Da',
      tabDecor: 'Sticker & Vẽ',
      tabExport: 'Xuất file',
      undo: 'Hoàn tác',
      redo: 'Làm lại',
      saveGallery: 'Lưu tủ ảnh',
      savedToast: 'Đã lưu vào Nhật ký trên máy',
      newSession: 'Chụp mới',
      retakeAnySlot: 'Chụp lại từng ô',
      captionLabel: 'Dòng chữ cuối khung',
      dateStamp: 'In ngày chụp',
      logoMark: 'Ký hiệu studio',
      customPngFrame: 'Tải khung PNG / Idol Overlay',
      clearCustomFrame: 'Gỡ khung PNG',
      mirrorExportSame: 'Giữ đúng chiều gương',
      mirrorExportTrue: 'Lật đúng chữ trên áo',
      addText: 'Thêm chữ',
      brushMode: 'Bút vẽ tay',
      clearBrush: 'Xóa hết nét vẽ',
      undoBrush: 'Xóa nét vừa vẽ',
      deleteSelected: 'Xóa mục đang chọn',
      exportingLabel: 'Đang dựng file chuẩn studio...',
      cancelExport: 'Hủy xuất',
      checkInToggle: 'Bật mộc Chấm Công trên ảnh',
      checkInName: 'Tên / Biệt danh',
      checkInPlace: 'Địa điểm / Tuyến đường',
      checkInNote: 'Ghi chú ngắn',
      checkInCustom: 'Tên trạng thái tự tạo',
      checkInEnergy: 'Năng lượng / Pin xã hội',
      checkInStyle: 'Kiểu con dấu',
      checkInSaveLog: 'Lưu vào Nhật ký Chấm Công hôm nay',
      checkInSavedLog: 'Đã ghi sổ chấm công hôm nay!',
    },
    exportDone: {
      title: 'Ảnh của bạn đã sẵn sàng',
      downloadNow: 'Tải xuống ngay',
      shareNow: 'Chia sẻ',
      editMore: 'Sửa tiếp',
      shootAgain: 'Chụp bộ mới',
      inAppHint:
        'Bạn đang mở trong trình duyệt Zalo/Facebook/Instagram: hãy nhấn giữ trực tiếp vào ảnh bên trên và chọn "Lưu hình ảnh" nếu nút tải bị chặn.',
    },
    donate: {
      heading: 'Mời tác giả một ly cà phê nhỏ nhé?',
      sincereBody:
        'XE ÔM PTB hoàn toàn miễn phí, không quảng cáo, không gắn watermark ép buộc và 100% ảnh ở lại trên điện thoại bạn. Nếu bộ ảnh vừa chụp làm bạn thấy vui hơn một chút sau giờ làm hay giữa lúc kẹt xe, bạn có thể mời mình ly trà đá hoặc cà phê để mình có thêm động lực duy trì và vẽ thêm nhiều khung hình xịn hơn nữa nha.',
      sincereFootnote:
        'Chỉ cần bạn thích và chia sẻ cho bạn bè đã là món quà rất lớn rồi — cảm ơn bạn thật nhiều!',
      customAmountPlaceholder: 'Tự nhập (VNĐ)',
      freeAmountOption: 'Tùy tâm trên app',
      notePlaceholder: 'Lời nhắn động viên (tùy chọn)',
      copyAccount: 'Sao chép STK',
      copied: 'Đã sao chép!',
      bankLabel: 'Ngân hàng',
      accountLabel: 'Số tài khoản',
      holderLabel: 'Chủ tài khoản',
      noteLabel: 'Nội dung CK',
      dismissLater: 'Để lần sau nhé',
      reopenCard: 'Mở mã QR ủng hộ tác giả',
      hostConfigBtn: 'Đổi STK (Chủ web)',
      hostConfigTitle: 'Cấu hình tài khoản nhận ủng hộ (Lưu cục bộ)',
      hostConfigSave: 'Lưu thông tin STK',
      scanHint: 'Quét trực tiếp bằng mọi app Ngân hàng VN (VietQR / Napas 247)',
    },
    timeline: {
      title: 'Nhật ký Chấm Công & Tủ Ảnh',
      tabCheckIn: 'Chấm công ngày',
      tabGallery: 'Tủ ảnh đã lưu',
      workDuration: 'Tổng giờ làm',
      hangoutDuration: 'Thời gian đi chơi',
      streak: 'Chuỗi chấm công',
      daysUnit: 'ngày',
      emptyCheckIn: 'Chưa có lượt chấm công nào. Hãy bật Chấm Công khi chụp hoặc bấm "Ghi sổ chấm công" trong Studio!',
      emptyGallery: 'Tủ ảnh đang trống. Lưu các dải ảnh yêu thích để mở lại chỉnh sửa bất kỳ lúc nào.',
      buildDayStrip: 'Ghép Dải "Một Ngày Của Tôi"',
      selectedCount: 'Đã chọn',
      wipeAll: 'Xóa sạch toàn bộ dữ liệu',
      wipeConfirm: 'Xóa vĩnh viễn toàn bộ tủ ảnh & nhật ký chấm công trên thiết bị này?',
      openSession: 'Mở sửa tiếp',
      deleteItem: 'Xóa',
      allFilter: 'Tất cả',
    },
    decal: {
      title: 'Trình tạo Decal QR dán lưng tài xế',
      subtitle: 'Xuất file PNG độ nét cao 300 DPI tối ưu quét từ yên sau xe máy',
      urlLabel: 'Đường link web mở ra khi quét QR',
      headlineLabel: 'Dòng tiêu đề lớn bắt mắt',
      sublineLabel: 'Dòng mô tả bên dưới',
      driverTagLabel: 'Nhãn trên cùng',
      downloadBtn: 'Tải Poster Decal PNG (300 DPI)',
    },
  },
  en: {
    brandName: 'XE ÔM PTB',
    brandSub: 'KROMA STUDIO',
    navBooth: 'Booth',
    navTimeline: 'Timeline',
    navDecal: 'Rider Decal',
    navSupport: 'Tip Jar',
    heroTitleLine1: 'Studio 4-cut strips,',
    heroTitleLine2: 'built for your ride & daily check-in.',
    heroDesc:
      'Scan behind your motorbike driver and shoot one-handed in seconds — zero app installs, zero sign-ups, 100% private 300-DPI strips on your phone.',
    heroCtaPrimary: 'Open Photo Booth',
    heroCtaCheckIn: 'Daily Check-In Mode',
    heroCtaUpload: 'Upload Photos',
    heroTrustNote: '100% Free · Works Offline · Zero Server Uploads',
    showcaseTitle: 'Four signature color looks & Saigon street frames',
    showcaseDesc:
      'From reflective Xe Ôm Hi-Vis and punch-clock time-cards to airy Harufilm pastels and Photoism monochrome — tap any look to start pre-configured.',
    checkinSectionTitle: 'Life Time-Card — from clock-in to late-night home safe',
    checkinSectionDesc:
      'Stamp every part of your day with second-accurate time badges, automatic shift & hangout duration tracking, and a 4-cut Day-in-a-Life strip builder.',
    checkinQuickLaunch: 'Shoot with this status',
    privacyTitle: 'Engineered for one-handed mobile speed & total privacy',
    privacyDesc:
      'WebGL2 grading, 300-DPI compositing, 4×6 print PDFs, animated GIFs, and Live Moment videos all execute locally inside your browser — even offline.',
    decalSectionTitle: 'Print-Ready Rider Back-Decal QR Maker',
    decalSectionDesc:
      'Promoting your photobooth on ride-hailing drivers’ jackets? Generate a high-contrast 300-DPI scannable A5 decal poster in one click.',
    decalSectionCta: 'Open Decal QR Maker',
    footerLine: 'XE ÔM PTB · KROMA STUDIO — Free, privacy-first browser photobooth.',
    booth: {
      startShoot: 'Capture',
      cancel: 'Cancel',
      retakeSlot: 'Retake slot',
      switchCamera: 'Flip cam',
      mirrorOn: 'Mirror: On',
      mirrorOff: 'Mirror: Off',
      ringLight: 'Ring Light',
      layout: 'Layout',
      filter: 'Color Look',
      checkIn: 'Check-In',
      timer: 'Timer',
      instant: 'Instant',
      pickBestOn: 'Shoot extra & pick',
      pickBestOff: 'Exact shots',
      demoMode: 'Use Studio Demo',
      uploadMode: 'Upload Photos',
      retryCamera: 'Retry Camera',
      soundOn: 'Sound: On',
      soundOff: 'Sound: Off',
      pausedTab: 'Countdown paused while tab was hidden',
      uploadAction: 'Choose photos from device',
      backHome: 'Home',
      cameraConnecting: 'Connecting camera...',
      cameraErrorTitle: 'Camera Unavailable',
    },
    select: {
      title: 'Pick your favorite frames',
      subtitle: 'Tap to select or reorder slots before decorating',
      confirm: 'Continue to Studio',
      backCapture: 'Retake All',
      moveLeft: 'Move earlier',
      moveRight: 'Move later',
      retake: 'Retake',
    },
    studio: {
      tabFrame: 'Frame',
      tabCheckIn: 'Check-In',
      tabColor: 'Color',
      tabDecor: 'Stickers & Draw',
      tabExport: 'Export',
      undo: 'Undo',
      redo: 'Redo',
      saveGallery: 'Save to Vault',
      savedToast: 'Saved locally to Vault',
      newSession: 'New Shoot',
      retakeAnySlot: 'Retake individual slot',
      captionLabel: 'Footer caption',
      dateStamp: 'Date stamp',
      logoMark: 'Studio mark',
      customPngFrame: 'Upload PNG / Idol Overlay',
      clearCustomFrame: 'Remove PNG',
      mirrorExportSame: 'Keep mirror orientation',
      mirrorExportTrue: 'Un-mirror true text',
      addText: 'Add Text',
      brushMode: 'Freehand Brush',
      clearBrush: 'Clear strokes',
      undoBrush: 'Undo stroke',
      deleteSelected: 'Delete selected',
      exportingLabel: 'Rendering studio file...',
      cancelExport: 'Cancel',
      checkInToggle: 'Show Check-In Stamp on strip',
      checkInName: 'Name / Handle',
      checkInPlace: 'Place / Route',
      checkInNote: 'Short note',
      checkInCustom: 'Custom status label',
      checkInEnergy: 'Energy / Social battery',
      checkInStyle: 'Stamp style',
      checkInSaveLog: 'Log into Today’s Check-In Timeline',
      checkInSavedLog: 'Logged to Today’s Timeline!',
    },
    exportDone: {
      title: 'Your strip is ready',
      downloadNow: 'Download Now',
      shareNow: 'Share',
      editMore: 'Keep Editing',
      shootAgain: 'New Session',
      inAppHint:
        'Opened inside an in-app browser (Zalo/FB/IG): long-press the preview image above and tap "Save Image" if direct download is restricted.',
    },
    donate: {
      heading: 'Buy the creator a small coffee?',
      sincereBody:
        'XE ÔM PTB is 100% free, ad-free, watermark-free, and keeps every photo privately on your device. If your photos brought a smile to your commute or workday, a small tip helps keep the studio alive and fund new frames.',
      sincereFootnote:
        'Simply enjoying it and sharing with friends already means the world — thank you!',
      customAmountPlaceholder: 'Custom (VND)',
      freeAmountOption: 'Any amount in app',
      notePlaceholder: 'Encouraging note (optional)',
      copyAccount: 'Copy Account',
      copied: 'Copied!',
      bankLabel: 'Bank',
      accountLabel: 'Account No.',
      holderLabel: 'Account Holder',
      noteLabel: 'Transfer Note',
      dismissLater: 'Maybe next time',
      reopenCard: 'Show Creator Tip QR',
      hostConfigBtn: 'Edit Bank (Host)',
      hostConfigTitle: 'Configure Creator Tip Bank Account (Local)',
      hostConfigSave: 'Save Bank Details',
      scanHint: 'Scan with any Vietnamese banking app (VietQR / Napas 247)',
    },
    timeline: {
      title: 'Check-In Timeline & Vault',
      tabCheckIn: 'Daily Check-Ins',
      tabGallery: 'Saved Strips',
      workDuration: 'Work Shift',
      hangoutDuration: 'Hangout Time',
      streak: 'Streak',
      daysUnit: 'days',
      emptyCheckIn: 'No check-ins logged yet. Enable Check-In while shooting or tap "Log into Today’s Timeline" in Studio.',
      emptyGallery: 'No saved strips yet. Save favorite sessions to reopen and edit anytime.',
      buildDayStrip: 'Build "Day-in-a-Life" Strip',
      selectedCount: 'Selected',
      wipeAll: 'Wipe All Local Data',
      wipeConfirm: 'Permanently delete all saved strips and check-in logs from this device?',
      openSession: 'Reopen',
      deleteItem: 'Delete',
      allFilter: 'All',
    },
    decal: {
      title: 'Rider Back-Decal QR Maker',
      subtitle: 'Export a 300-DPI high-contrast PNG decal scannable from the pillion seat',
      urlLabel: 'Destination URL encoded in QR',
      headlineLabel: 'Primary bold headline',
      sublineLabel: 'Secondary callout',
      driverTagLabel: 'Top badge label',
      downloadBtn: 'Download 300-DPI Decal PNG',
    },
  },
};
