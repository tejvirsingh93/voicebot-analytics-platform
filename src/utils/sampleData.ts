export const generateSampleData = () => {
  const data = [];
  const dispositions = [
    'DSCN_PARTIAL',
    'AP',
    'PTP',
    'RTP',
    'WRNG',
    'MAIN_MESSAGE',
    'DND',
    'CLBK',
    'DISPUTE',
    'DECEASED',
    'NO_LOAN',
    'AGENT_CALLBACK',
    'VOICEMAIL_DETECTED',
    'VOICEMAIL_MESSAGE',
    'NA'
  ];
  const subDispositions = [
    'DSCN_PARTIAL', 'AP_RESPONSE',
    'ptp_response', 'due_date',
    'long_date',    'wrong_num',
    'fallback',     'ptp_today',
    'no_input',     'ptp_tomorrow',
    'DND',          'INITIAL_AFFIRM',
    'in_week',      'third_party',
    'callback',     'NA'
  ];
  const hangupBy = ['Carrier', 'Callee', 'Plivo', 'Error'];
  const campaigns = [' Mannpuram_PostDue_24Feb_Hindi', ' Mannpuram_PostDue_South', ' Mannpuram_PreDue_Alerts'];
  const botPhones = ['+918031136005', '+918031136006'];

  const now = new Date();
  
  for (let i = 0; i < 2000; i++) {
    // Generate dates over the last 60 days to stretch it out into multi-day/multi-week
    const dateOffset = Math.floor(Math.random() * 60 * 24 * 60 * 60 * 1000);
    const callDate = new Date(now.getTime() - dateOffset);
    
    // Status distribution leaning heavily on COMPLETED and BUSY/NO ANSWER
    const statusRand = Math.random();
    let status = 'COMPLETED';
    if (statusRand < 0.3) status = 'BUSY';
    else if (statusRand < 0.5) status = 'NO ANSWER';
    else if (statusRand < 0.55) status = 'FAILED';

    let duration = 0;
    let disp = 'NA';
    let subDisp = 'NA';
    let answeredTime = 'NA';

    if (status === 'COMPLETED') {
      duration = Math.floor(Math.random() * 240) + 10; // 10 to 250 seconds
      answeredTime = new Date(callDate.getTime() + Math.floor(Math.random() * 15) * 1000).toISOString();
      
      const dispRand = Math.random();
      if (dispRand < 0.3) {
        disp = 'PTP';
        subDisp = ['ptp_response', 'ptp_today', 'ptp_tomorrow', 'in_week'][Math.floor(Math.random() * 4)];
      } else if (dispRand < 0.5) {
        disp = 'RTP';
        subDisp = ['due_date', 'long_date', 'third_party'][Math.floor(Math.random() * 3)];
      } else if (dispRand < 0.6) {
        disp = 'WRNG';
        subDisp = 'wrong_num';
      } else if (dispRand < 0.7) {
        disp = 'CLBK';
        subDisp = 'callback';
      } else if (dispRand < 0.8) {
        disp = 'DSCN_PARTIAL';
        subDisp = 'DSCN_PARTIAL';
      } else if (dispRand < 0.9) {
         disp = 'AP';
         subDisp = ['AP_RESPONSE', 'INITIAL_AFFIRM'][Math.floor(Math.random() * 2)];
      } else {
        disp = dispositions[Math.floor(Math.random() * 14)]; // Random from remaining except NA
        subDisp = subDispositions[Math.floor(Math.random() * 15)]; 
      }
    } else {
        // Failed / No Answer / Busy usually don't have disposition
        duration = Math.floor(Math.random() * 5); 
    }

    // Call end time
    const callEnd = new Date(callDate.getTime() + duration * 1000);

    data.push({
      'Call Id': `uuid-${Math.floor(Math.random() * 1000000000)}`,
      'Phone Number': `91${Math.floor(7000000000 + Math.random() * 2999999999)}`,
      'campaign Name': campaigns[Math.floor(Math.random() * campaigns.length)],
      'source_phone': botPhones[Math.floor(Math.random() * botPhones.length)],
      'inserted_date': callDate.toISOString().split('T')[0],
      'Call duration': duration,
      'Minutes Deducted': Math.ceil(duration / 60),
      'Call URL': status === 'COMPLETED' ? `https://example.media.plivo.com/v1/Account/Recording/${i}.mp3` : 'NA',
      'STS': status,
      'Call Hangup By': hangupBy[Math.floor(Math.random() * hangupBy.length)],
      'Calling_triggered_time': callDate.toISOString().replace('T', ' ').substring(0, 19),
      'Call Hungup time': callEnd.toISOString().replace('T', ' ').substring(0, 19),
      'Call Answered time': answeredTime !== 'NA' ? answeredTime.replace('T', ' ').substring(0, 19) : 'NA',
      'Call Attempts': Math.floor(Math.random() * 3) + 1,
      'disposition': disp,
      'Disposition_VO2': subDisp,
      'due_amount': Math.floor(Math.random() * 5000) + 1000,
      'product_description': ['TWO WHEELER LOAN', 'PERSONAL LOAN', 'GOLD LOAN'][Math.floor(Math.random() * 3)],
    });
  }
  
  // Add some specific funnel data points to make the funnel look good
  for (let i = 0; i < 300; i++) {
    const callDate = new Date(now.getTime() - Math.floor(Math.random() * 15 * 24 * 60 * 60 * 1000));
    const duration = 120 + Math.floor(Math.random() * 180); // Longer calls
    const callEnd = new Date(callDate.getTime() + duration * 1000);
    const answeredTime = new Date(callDate.getTime() + 5 * 1000).toISOString();
    
    data.push({
      'Call Id': `uuid-funnel-${Math.floor(Math.random() * 1000000000)}`,
      'Phone Number': `91${Math.floor(7000000000 + Math.random() * 2999999999)}`,
      'campaign Name': campaigns[0],
      'source_phone': botPhones[0],
      'inserted_date': callDate.toISOString().split('T')[0],
      'Call duration': duration,
      'Minutes Deducted': Math.ceil(duration / 60),
      'Call URL': `https://example.media.plivo.com/v1/Account/Recording/funnel-${i}.mp3`,
      'STS': 'COMPLETED',
      'Call Hangup By': 'Callee',
      'Calling_triggered_time': callDate.toISOString().replace('T', ' ').substring(0, 19),
      'Call Hungup time': callEnd.toISOString().replace('T', ' ').substring(0, 19),
      'Call Answered time': answeredTime.replace('T', ' ').substring(0, 19),
      'Call Attempts': 1,
      'disposition': 'PTP',
      'Disposition_VO2': 'ptp_today',
      'due_amount': Math.floor(Math.random() * 5000) + 1000,
      'product_description': 'TWO WHEELER LOAN',
    });
  }

  return data;
};
