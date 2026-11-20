export function getErrorMessage(error) {
  const apiError = error?.response?.data?.error;
  if (apiError) {
    if (apiError.details?.length) {
      return apiError.details.map((detail) => detail.message).join('. ');
    }
    return apiError.message || apiError.code;
  }
  if (error?.code === 'ERR_NETWORK') return 'Cannot reach the API. Is the backend running?';
  return error?.message || 'Something went wrong';
}

export function fieldErrorsFromApi(error) {
  const details = error?.response?.data?.error?.details;
  if (!Array.isArray(details)) return {};
  return details.reduce((acc, detail) => {
    if (detail.path) acc[detail.path] = detail.message;
    return acc;
  }, {});
}
