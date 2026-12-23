const ErrorMessage = ({ message, className }) => {
  return (
    <div className="
      rounded-md border-red-100 border p-3 text-sm text-red-800
      ${className}
    ">
      {message}
    </div>
  )
}

export default ErrorMessage
export { ErrorMessage }