const LoadingSpinner = () => {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="inline-flex rounded-full animate-spin h-8 w-8 border-2 border-current border-b-0">
      </div>
    </div>
  )
}

export default LoadingSpinner
export { LoadingSpinner }