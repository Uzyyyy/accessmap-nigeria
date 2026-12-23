const Input = ({ type = 'text', value, onChange, placeholder, disabled, className, ...props }) => {
  return (
    <input
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      disabled={disabled}
      className="
        block w-full rounded-md border-0 py-2.5 px-3 text-base ring-1 ring-inset ring-gray-200 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2
        ${className}
      "
      {...props}
    />
  )
}

export default Input
export { Input }