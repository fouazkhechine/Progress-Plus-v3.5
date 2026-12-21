(function (global) {
  'use strict';

  const App = global.WebetuApp;

  function renderCards() {
    const { $, escapeHtml, isSafeImg, QRGen } = App;
    const info = App.getStudentDisplay();
    const prof = App.state.profile || {};
    const dia = prof.dia || {};
    const uuid = (App.state.session && App.state.session.uuid) || '';
    const currentYearCode = (prof.annee && prof.annee.code) || info.year;
    const diaYearCode = dia.anneeAcademiqueCode || info.year;
    const isCurrentYear = String(diaYearCode) === String(currentYearCode);
    const qrColor = isCurrentYear ? '#000000' : '#F24C4C';
    const birthDateOnly = String(info.birth || '').split(' ')[0];
    const birthLine = info.birthPlace ? `${birthDateOnly}\u00A0\u00A0\u00A0\u00A0${info.birthPlace}` : birthDateOnly;

    const etabEl = $('cardEtabAr');
    etabEl.textContent = info.etabAr;
    etabEl.classList.toggle('is-compact', info.etabAr.includes('الصحة'));

    $('cardYear').textContent = `السنة الجامعية ${diaYearCode}`;
    $('cardMatricule').textContent = info.matricule;

    const etabLogo = $('cardEtabLogo');
    if (isSafeImg(prof.etabLogoBase64)) {
      etabLogo.src = prof.etabLogoBase64;
      etabLogo.classList.remove('hidden');
    } else {
      etabLogo.classList.add('hidden');
    }

    const photoSrc = isSafeImg(prof.photoBase64) ? prof.photoBase64 : 'assets/cards/profile_placeholder.jpg';
    const photoHtml = `<img src="${photoSrc}" alt="" />`;
    $('cardPhotoBox').innerHTML = photoHtml;
    $('cardBackPhoto').innerHTML = photoHtml;
    $('cardQrFront').innerHTML = QRGen.toSvg(`https://progres.mesrs.dz/checkInscription/${uuid}`, qrColor, 'transparent');

    $('cardFrontInfo').innerHTML = `
      <div class="of-line"><span class="of-k">اللقب</span></div>
      <div class="of-line"><span class="of-v-ar">${escapeHtml(info.nomAr)}</span><span class="of-v-lt">${escapeHtml(info.nomFr)}</span></div>
      <div class="of-line"><span class="of-k">الإسم</span></div>
      <div class="of-line"><span class="of-v-ar">${escapeHtml(info.prenomAr)}</span><span class="of-v-lt">${escapeHtml(info.prenomFr)}</span></div>
      <div class="of-line"><span class="of-k">تاريخ و مكان الميلاد</span></div>
      <div class="of-line-start"><span class="of-v-ar full">${escapeHtml(birthLine)}</span></div>
      <div class="of-line"><span class="of-k">الميدان</span></div>
      <div class="of-line"><span class="of-v-ar full">${escapeHtml(info.domaine)}</span></div>
      ${info.filiere && info.filiere !== '—' ? `
        <div class="of-line"><span class="of-k">الفرع</span></div>
        <div class="of-line"><span class="of-v-ar full">${escapeHtml(info.filiere)}</span></div>
      ` : ''}
      ${info.niveau ? `<div class="of-line"><span class="of-v-ar full">${escapeHtml(info.niveau)}</span></div>` : ''}
    `;

    const heb = prof.hebergement;
    const trans = prof.transport;
    const hasResidence = !!(heb && (heb.idDou != null || heb.idResidance != null || heb.llResidanceArabe || heb.llResidance));
    const hasTransport = !!(trans && (trans.transportPayed || trans.id || trans.paye));

    const backLayer = $('cardBackLayer');
    const onouLogo = $('cardOnouLogo');
    $('cardBackYear').textContent = `السنة الجامعية ${diaYearCode}`;
    $('cardBackMatricule').textContent = info.matricule;

    if (hasResidence) {
      $('cardBackBg').src = 'assets/cards/carteback.jpg';
      backLayer.classList.remove('hidden');
      onouLogo.classList.remove('hidden', 'is-transport');
      $('cardBackDou').textContent = heb.llDouArabe || heb.llDou || 'مديرية الخدمات الجامعية';
      const affect = heb.llAffectation || [heb.pavillon, heb.chambre].filter(Boolean).join(' / ') || '—';
      $('cardBackInfo').innerHTML = `
        <div class="of-line"><span class="of-k">اللقب</span></div>
        <div class="of-line"><span class="of-v-ar">${escapeHtml(info.nomAr)}</span><span class="of-v-lt">${escapeHtml(info.nomFr)}</span></div>
        <div class="of-line"><span class="of-k">الإسم</span></div>
        <div class="of-line"><span class="of-v-ar">${escapeHtml(info.prenomAr)}</span><span class="of-v-lt">${escapeHtml(info.prenomFr)}</span></div>
        <div class="of-line"><span class="of-k">تاريخ و مكان الميلاد</span></div>
        <div class="of-line-start"><span class="of-v-ar full">${escapeHtml(birthLine)}</span></div>
        <div class="of-line"><span class="of-k">الإقامة</span></div>
        <div class="of-line"><span class="of-v-ar full">${escapeHtml(heb.llResidanceArabe || heb.llResidance || 'إقامة جامعية')}</span></div>
        <div class="of-line"><span class="of-v-ar">الجناح و الغرفة</span><span class="of-v-heavy">${escapeHtml(affect)}</span></div>
        ${hasTransport ? `<div class="of-line" style="margin-top:0.4cqi"><span class="of-v-ar full">يستفيد هذا الطالب من خدمات النقل</span></div>` : ''}
      `;
      $('cardQrBack').innerHTML = QRGen.toSvg(`https://progres.mesrs.dz/checkHebergement/${uuid}`, qrColor, 'transparent');
    } else if (hasTransport) {
      $('cardBackBg').src = 'assets/cards/cartetransport.jpg';
      backLayer.classList.remove('hidden');
      onouLogo.classList.remove('hidden');
      onouLogo.classList.add('is-transport');
      $('cardBackDou').textContent = trans.llDouArabe || trans.llDou || 'مديرية الخدمات الجامعية';
      $('cardBackInfo').innerHTML = `
        <div class="of-line"><span class="of-k">اللقب</span></div>
        <div class="of-line"><span class="of-v-ar">${escapeHtml(info.nomAr)}</span><span class="of-v-lt">${escapeHtml(info.nomFr)}</span></div>
        <div class="of-line"><span class="of-k">الإسم</span></div>
        <div class="of-line"><span class="of-v-ar">${escapeHtml(info.prenomAr)}</span><span class="of-v-lt">${escapeHtml(info.prenomFr)}</span></div>
        <div class="of-line"><span class="of-k">تاريخ و مكان الميلاد</span></div>
        <div class="of-line-start"><span class="of-v-ar full">${escapeHtml(birthLine)}</span></div>
      `;
      $('cardQrBack').innerHTML = QRGen.toSvg(`https://progres.mesrs.dz/checkTransport/${uuid}`, qrColor, 'transparent');
    } else {
      $('cardBackBg').src = 'assets/cards/cartebackvide.jpg';
      backLayer.classList.add('hidden');
    }

    $('officialCard3d').classList.toggle('is-flipped', App.ui.cardFlipped);
    $('officialViewport').classList.add('is-vertical');
    $('officialViewport').classList.remove('is-horizontal');
  }

  function closeFullscreenCard() {
    const vp = App.$('officialViewport');
    const wrap = document.querySelector('.card-stage-wrap');
    if (vp && wrap && vp.parentElement !== wrap) {
      wrap.insertBefore(vp, wrap.firstChild);
    }
    const ov = App.$('fsCardOverlay');
    if (ov) ov.classList.add('hidden');
  }

  Object.assign(App, { renderCards, closeFullscreenCard });
})(window);
