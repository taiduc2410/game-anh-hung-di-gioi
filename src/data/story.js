// Original setting: the "Hắc Tinh" rifts tear open above the cities; Kaelen carries the Devouring Mark.
export const HERO_NAME = 'Kaelen';

export const CHAPTERS = [
    {
        title: 'Chương 1 · Dấu Ấn Thôn Phệ',
        intro: [
            { who: 'Hội Thợ Săn', text: 'Vết nứt hạng E vừa mở dưới tàn tích tàu điện ngầm. Chỉ cần một thợ săn là đủ dọn dẹp.' },
            { who: HERO_NAME, text: 'Lại là đơn lẻ... Nhưng vết khắc trên tay mình đang nóng lên. Nó muốn thứ gì đó trong kia.' }
        ],
        outro: 'Thủ lĩnh gục xuống, và từ xác nó trào ra một dòng bóng. Ấn Ký Thôn Phệ đáp lại: kẻ ngã xuống có thể đứng dậy phục vụ ngươi.'
    },
    {
        title: 'Chương 2 · Đầm Lầy Thì Thầm',
        intro: [
            { who: 'Lira', text: 'Đừng đi một mình. Hội đã giấu số vết nứt thật sự đang mở. Có kẻ đang cố tình kích hoạt chúng.' },
            { who: HERO_NAME, text: 'Vậy thì ta đi theo dấu vết. Bóng của ta sẽ không bao giờ phản bội.' }
        ],
        outro: 'Trong sào huyệt kiến độc có một mảnh pha lê đen khắc ký hiệu lạ — dấu của một tổ chức nào đó.'
    },
    {
        title: 'Chương 3 · Biển Cát Lưu Đày',
        intro: [
            { who: 'Lira', text: 'Pha lê đen tuồn ra từ sa mạc. Bọn buôn lậu đang đổi nó lấy linh hồn quái vật.' },
            { who: HERO_NAME, text: 'Ai đứng sau chúng, ta sẽ lôi ra ánh sáng.' }
        ],
        outro: 'Tù trưởng orc chỉ kịp thì thầm một cái tên: "Chúa Tể Hắc Tinh".'
    },
    {
        title: 'Chương 4 · Rừng Kiến Đen',
        intro: [
            { who: 'Lira', text: 'Đây là vết nứt hạng B. Hội yêu cầu rút lui, nhưng đàn kiến này đang tiến về phía thành phố.' },
            { who: HERO_NAME, text: 'Không ai khác chặn được chúng. Quân đoàn, theo ta!' }
        ],
        outro: 'Kiến chúa tan vào bóng tối và nhập hàng ngũ của ngươi. Sức mạnh Ấn Ký đang lớn dần.'
    },
    {
        title: 'Chương 5 · Pháo Đài Chiến Tranh',
        intro: [
            { who: 'Lira', text: 'Bọn orc không thể tự xây pháo đài này. Có ai đó trao cho chúng bản thiết kế.' },
            { who: HERO_NAME, text: 'Vậy chúng ta phá nó, rồi tìm tay chủ mưu.' }
        ],
        outro: 'Trong phòng chỉ huy là một bản đồ đánh dấu mọi vết nứt sắp mở. Điểm cuối cùng nằm ở núi lửa phương Bắc.'
    },
    {
        title: 'Chương 6 · Hầm Băng Vĩnh Cửu',
        intro: [
            { who: HERO_NAME, text: 'Băng này không tự nhiên. Có ai đó đang rút nhiệt khỏi cả vùng.' },
            { who: 'Lira', text: 'Cẩn thận. Lãnh chúa băng canh giữ một trong ba Hắc Tinh Lõi.' }
        ],
        outro: 'Lõi Hắc Tinh thứ nhất vỡ vụn. Ba lõi, ba vết nứt lớn, một âm mưu.'
    },
    {
        title: 'Chương 7 · Lâu Đài Tro Tàn',
        intro: [
            { who: 'Lira', text: 'Lâu đài quỷ xuất hiện chỉ sau một đêm. Hạng S — không ai còn sống trở ra.' },
            { who: HERO_NAME, text: 'Vậy thì sẽ có người đầu tiên.' }
        ],
        outro: 'Quỷ vương ngã xuống. Cánh cổng cuối cùng hiện ra phía sau ngai vàng: Miệng Núi Lửa.'
    },
    {
        title: 'Chương cuối · Lò Rèn Hắc Diệm',
        intro: [
            { who: 'Chúa Tể Hắc Tinh', text: 'Ngươi mang Ấn Ký của ta, đứa trẻ. Hãy trở về với ta.' },
            { who: HERO_NAME, text: 'Ấn Ký này là của ta. Và quân đoàn này cũng vậy.' }
        ],
        outro: 'Lò rèn sụp đổ. Nhưng Ấn Ký vẫn còn nóng... có lẽ cuộc chiến mới chỉ bắt đầu.'
    }
];

export function getChapter(index) {
    const safe = Math.max(0, Math.floor(index));
    const base = CHAPTERS[Math.min(safe, CHAPTERS.length - 1)];
    return safe < CHAPTERS.length
        ? base
        : { ...base, title: `Vòng ${Math.floor(safe / CHAPTERS.length) + 1} · ${base.title.split('·')[1]?.trim() || base.title}` };
}
