const publishedSurveyUrl='https://docs.google.com/forms/d/e/1FAIpQLSeP5mFEk0CdcidWG-t0wHs6SJOizW-CdJZ0YBV0KQbRXHGXEw/viewform';

export const endingSurveyUrl=params=>
  params.get('survey')==='1'&&params.get('demo')!=='1'?publishedSurveyUrl:'';
