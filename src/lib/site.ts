import pages from '../content/site.json';

export const SITE_NAME = '揆象';
export const SITE_ORIGIN = 'https://kuixiang.cn';

/** 公布后，反馈页用它打开邮件。留空则只提示尚未公布。 */
export const CONTACT_EMAIL = '';

/** 例如「京ICP备00000000号」。留空则页脚不显示。 */
export const ICP_NUMBER = '';

export type SitePageId = keyof typeof pages.pages;

export function sitePage(id: SitePageId) {
  return pages.pages[id];
}

export const FAQ = pages.faq;
