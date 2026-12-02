const sendResponse = (
  res,
  {
    statusCode = 200,
    success = true,
    message = 'Success',
    data = null,
    meta = null,
  }
) => {
  const response = {
    statusCode,
    success,
    message,
    ...(data !== null && { data }),
    ...(meta !== null && { meta }),
  };

  return res.status(statusCode).json(response);
};

export default sendResponse;
