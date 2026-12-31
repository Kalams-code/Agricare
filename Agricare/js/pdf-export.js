/* ==========================================================================
   AgriCare — Offline Bangla PDF & CSV Exporter (html2canvas + jsPDF)
   ========================================================================== */
(function (global) {
  'use strict';

  function buildPrintableWrapper(contentNode, titleText) {
    const { el } = global.Security;
    const wrapper = el('div', {
      className: 'agricare-pdf-root',
      style: [
        'position:fixed',
        'left:-99999px',
        'top:0',
        'width:794px',
        'background:#ffffff',
        'color:#0f172a',
        'padding:28px 32px',
        "font-family:'Hind Siliguri','Plus Jakarta Sans',sans-serif",
        'line-height:1.55',
        'box-sizing:border-box',
        'z-index:-1'
      ].join(';')
    });

    const dateStr = new Date().toLocaleString('bn-BD', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const header = el('div', {
      style: 'display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #064e3b;padding-bottom:12px;margin-bottom:18px;'
    }, [
      el('div', {}, [
        el('div', { style: 'font-size:20px;font-weight:800;color:#064e3b;', text: 'AgriCare (এগ্রিকেয়ার)' }),
        el('div', { style: 'font-size:13px;font-weight:700;color:#059669;', text: titleText || 'কৃষি প্রতিবেদন' })
      ]),
      el('div', { style: 'text-align:right;font-size:11px;color:#475569;' }, [
        el('div', { text: `প্রস্তুত: ${dateStr}` }),
        el('div', { text: 'কৃষকের ডিজিটাল সহকারী' })
      ])
    ]);

    const bodyClone = contentNode.cloneNode(true);
    bodyClone.querySelectorAll('.no-print').forEach(node => node.remove());

    const footer = el('div', {
      style: 'margin-top:20px;padding-top:10px;border-top:1px solid #cbd5e1;font-size:10.5px;color:#64748b;display:flex;justify-content:space-between;'
    }, [
      el('span', { text: 'AgriCare অফলাইন PDF প্রতিবেদন · ব্যক্তিগত তথ্য সুরক্ষিত' }),
      el('span', { text: 'হেল্পলাইন: ১৬১২৩ (কৃষি) | ১৬২৩৬ (ব্যাংক)' })
    ]);

    wrapper.appendChild(header);
    wrapper.appendChild(bodyClone);
    wrapper.appendChild(footer);
    return wrapper;
  }

  async function waitForFonts() {
    if (!document.fonts?.ready) return;
    await Promise.race([
      document.fonts.ready,
      new Promise(resolve => global.setTimeout(resolve, 700))
    ]);
  }

  async function exportElementToPdf(elementOrBuilder, filename = 'agricare-report.pdf', shareTitle = 'AgriCare প্রতিবেদন') {
    if (typeof global.html2canvas !== 'function' || !global.jspdf?.jsPDF) {
      global.AppShell?.toast('PDF লাইব্রেরি লোড হয়নি—পাতাটি রিফ্রেশ করুন', 'error');
      return false;
    }

    const sourceNode = typeof elementOrBuilder === 'function' ? elementOrBuilder() : elementOrBuilder;
    if (!sourceNode) {
      global.AppShell?.toast('PDF তৈরির তথ্য পাওয়া যায়নি', 'error');
      return false;
    }

    global.AppShell?.toast('বাংলা PDF তৈরি হচ্ছে…');
    const wrapper = buildPrintableWrapper(sourceNode, shareTitle);
    document.body.appendChild(wrapper);

    try {
      await waitForFonts();
      const canvas = await global.html2canvas(wrapper, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        windowWidth: 794
      });

      const { jsPDF } = global.jspdf;
      const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 10;
      const usableWidth = pageWidth - margin * 2;
      const usableHeight = pageHeight - margin * 2;

      const imgWidthMm = usableWidth;
      const totalImgHeightMm = (canvas.height * imgWidthMm) / canvas.width;

      if (totalImgHeightMm <= usableHeight) {
        doc.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', margin, margin, imgWidthMm, totalImgHeightMm);
      } else {
        // Slice canvas vertically per A4 page height so tall tables never clip
        const pxPerMm = canvas.width / imgWidthMm;
        const pageSlicePx = Math.floor(usableHeight * pxPerMm);
        let offsetY = 0;
        let pageIndex = 0;

        while (offsetY < canvas.height) {
          const sliceHeight = Math.min(pageSlicePx, canvas.height - offsetY);
          const pageCanvas = document.createElement('canvas');
          pageCanvas.width = canvas.width;
          pageCanvas.height = sliceHeight;
          const ctx = pageCanvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
          ctx.drawImage(canvas, 0, offsetY, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);

          if (pageIndex > 0) doc.addPage();
          const sliceMm = (sliceHeight * imgWidthMm) / canvas.width;
          doc.addImage(pageCanvas.toDataURL('image/jpeg', 0.94), 'JPEG', margin, margin, imgWidthMm, sliceMm);

          offsetY += sliceHeight;
          pageIndex += 1;
        }
      }

      const safeFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
      if (global.NativeBridge?.isNative?.()) {
        const dataUri = doc.output('datauristring');
        const base64 = dataUri.split(',')[1] || '';
        await global.NativeBridge.saveAndShareFile(safeFilename, base64, 'application/pdf', shareTitle);
        global.AppShell?.toast('PDF প্রস্তুত—শেয়ার বা সংরক্ষণ করুন', 'success');
      } else {
        doc.save(safeFilename);
        global.AppShell?.toast('PDF ফাইল ডাউনলোড হয়েছে', 'success');
      }
      return true;
    } catch (err) {
      global.AppShell?.toast(err?.message || 'PDF তৈরি করা যায়নি', 'error');
      return false;
    } finally {
      wrapper.remove();
    }
  }

  async function exportCsvFile(filename = 'agricare-data.csv', csvContent = '', shareTitle = 'AgriCare CSV হিসাব') {
    const safeFilename = filename.endsWith('.csv') ? filename : `${filename}.csv`;
    const withBom = csvContent.startsWith('\uFEFF') ? csvContent : `\uFEFF${csvContent}`;

    if (global.NativeBridge?.isNative?.()) {
      const bytes = new TextEncoder().encode(withBom);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
      const base64 = global.btoa(binary);
      await global.NativeBridge.saveAndShareFile(safeFilename, base64, 'text/csv', shareTitle);
      global.AppShell?.toast('CSV প্রস্তুত—শেয়ার বা সংরক্ষণ করুন', 'success');
      return true;
    }

    const blob = new Blob([withBom], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    global.setTimeout(() => URL.revokeObjectURL(url), 1000);
    global.AppShell?.toast('CSV ফাইল ডাউনলোড হয়েছে', 'success');
    return true;
  }

  global.PdfExport = {
    exportElementToPdf,
    exportCsvFile
  };
})(window);
