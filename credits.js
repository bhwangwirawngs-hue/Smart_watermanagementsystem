/* ==========================================================================
   credits.js — ข้อมูลสมาชิกทีมผู้จัดทำ + ตัวจัดการ Credit Modal
   ใช้ร่วมกันทั้งหน้า welcome.html และ index.html
   ==========================================================================
   แก้ไขรายชื่อสมาชิกได้ที่ตัวแปร CREDITS ด้านล่างนี้เพียงจุดเดียว
   ทั้งสองหน้าจะแสดงผลข้อมูลชุดเดียวกันโดยอัตโนมัติ
   ========================================================================== */

const CREDITS = [
  { name: 'นายอิทธินม บดขุนทด', role: 'Arduino AI Model Training', icon: 'bi-cpu' },
  { name: 'นายบุณยพัต หวังวีระวงศ์', role: 'Prototype Model Design & Construction', icon: 'bi-box-seam' },
  { name: 'นายภาสวิชญ์ อนุกูล', role: 'Website & Prototype Model Design', icon: 'bi-palette' },
  { name: 'นายรัชพล หมื่นประชุม', role: 'Arduino AI Training & Prototype Model Creation', icon: 'bi-code-slash' },
  { name: 'นางสาวบุษยรังสี บุญสาร', role: 'Presentation & Pitch Deck Design', icon: 'bi-easel' }
];

/**
 * วาดรายชื่อสมาชิกลงใน element ที่มี id ตรงกับ containerId
 */
function renderCredits(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;

  el.innerHTML = CREDITS.map((member) => `
    <li class="credit-item">
      <span class="credit-icon"><i class="bi ${member.icon}"></i></span>
      <span class="credit-info">
        <span class="credit-name">${member.name}</span>
        <span class="credit-role">${member.role}</span>
      </span>
    </li>
  `).join('');
}

window.addEventListener('languageChange', () => {
  renderCredits('creditList');
});

/**
 * ผูก event เปิด/ปิด Credit Modal
 * triggerId      = id ของปุ่มที่ใช้เปิด modal
 * modalId        = id ของ modal overlay
 * closeSelector  = selector ของปุ่ม/element ที่ใช้ปิด modal (เช่น '[data-close-modal]')
 */
function setupCreditModal(triggerId, modalId, closeSelector) {
  const trigger = document.getElementById(triggerId);
  const modal = document.getElementById(modalId);
  if (!trigger || !modal) return;

  const openModal = () => {
    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  };

  const closeModal = () => {
    modal.classList.remove('is-open');
    document.body.style.overflow = '';
  };

  trigger.addEventListener('click', openModal);

  modal.querySelectorAll(closeSelector).forEach((el) => {
    el.addEventListener('click', closeModal);
  });

  // คลิกพื้นหลังนอกกล่อง modal เพื่อปิด
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  // กด Esc เพื่อปิด
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
  });
}
