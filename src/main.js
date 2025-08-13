import "mapbox-gl/dist/mapbox-gl.css"
import "./main.css"
import mapboxgl from "mapbox-gl"
import * as turf from "@turf/turf"
import { io } from "socket.io-client"

mapboxgl.accessToken = "pk.eyJ1IjoibmFqaW1vdiIsImEiOiJjbWRmazhzdG0wZHVzMmlzOGdrNHFreWV6In0.ENVcoFkxKIqNeCEax2JoFg"

const joinButton = document.querySelector( ".joinButton" )

const map = new mapboxgl.Map( {
	container: "map",
	style: "mapbox://styles/mapbox/streets-v12",
	attributionControl: false,
	logoPosition: "bottom-right",
	zoom: 9,
	center: [ 69.2753, 41.3126 ],
	hash: true,
	minZoom: 1,
	maxZoom: 18,
	projection: "mercator",
	preserveDrawingBuffer: true,
	antialias: true,
	optimizeForTerrain: false,
	renderWorldCopies: false,
	trackResize: true,
	failIfMajorPerformanceCaveat: false
} )

// Small device optimization
if (window.innerWidth <= 320) {
	map.dragPan.disable()
	map.scrollZoom.disable()
	map.doubleClickZoom.disable()
	setTimeout(() => {
		map.dragPan.enable()
		map.scrollZoom.enable()
		map.doubleClickZoom.enable()
	}, 2000)
}

// Handle map resize for mobile
window.addEventListener('resize', () => {
	setTimeout(() => {
		map.resize()
	}, 100)
})

// Error handling for small devices
map.on('error', (e) => {
	if (window.innerWidth <= 320) {
		setTimeout(() => {
			map.resize()
			map.setCenter([69.2753, 41.3126])
			map.setZoom(9)
		}, 1000)
	}
})

map.on( "load", async () => {
	const server = io( "http://localhost:3000" )
	serverConnection = server
	
	initializeTheme()
	
	// Welcome modal funksiyalari
	setupWelcomeModal( server )
	setupSearchModal()

	// Modal elements
	const modal = document.getElementById('joinModal')
	const closeBtn = document.querySelector('.close')
	const cancelBtn = document.getElementById('cancelBtn')
	const confirmBtn = document.getElementById('confirmBtn')
	const usernameInput = document.getElementById('usernameInput')
	const avatarInput = document.getElementById('avatarInput')
	const avatarPreview = document.getElementById('avatarPreview')

	// Show modal when join button clicked
	joinButton.onclick = () => {
		modal.style.display = 'block'
		usernameInput.focus()
	}

	// Close modal functions
	const closeModal = () => {
		modal.style.display = 'none'
		usernameInput.value = ''
		avatarInput.value = ''
		avatarPreview.classList.remove('show')
		avatarPreview.src = ''
	}

	closeBtn.onclick = closeModal
	cancelBtn.onclick = closeModal

	// Close modal when clicking outside
	window.onclick = (event) => {
		if (event.target === modal) {
			closeModal()
		}
	}

	// Avatar file upload functionality
	avatarInput.addEventListener('change', (event) => {
		const file = event.target.files[0]
		if (file && file.type.startsWith('image/')) {
			const reader = new FileReader()
			reader.onload = (e) => {
				avatarPreview.src = e.target.result
				avatarPreview.classList.add('show')
			}
			reader.readAsDataURL(file)
		} else {
			avatarPreview.classList.remove('show')
		}
	})

	// Confirm button functionality
	confirmBtn.onclick = () => {
		const username = usernameInput.value.trim()
		let avatar = avatarPreview.src

		if (!username) {
			usernameInput.focus()
			return
		}

		// Username tekshirish - agar bu username allaqachon ishlatilgan bo'lsa
		const joinedUsers = JSON.parse(localStorage.getItem('joinedUsers') || '[]')
		if (joinedUsers.includes(username)) {
			showErrorNotification(`"${username}" nomi allaqachon ishlatilgan!`)
			usernameInput.focus()
			return
		}

		// Use default avatar if no file selected
		if (!avatar) {
			avatar = "https://www.kindpng.com/picc/m/22-223863_no-avatar-png-circle-transparent-png.png"
		}

		navigator.geolocation.getCurrentPosition(({ coords }) => {
			const coordinates = [
				coords.longitude + Math.random() * Math.random(),
				coords.latitude + Math.random() * Math.random(),
			]

					// Current user ma'lumotlarini saqlash
			currentUser = {
				username: username,
				avatar: avatar,
				coordinates: coordinates,
			}

			server.emit("new_user", currentUser)
			
			// Username ni joinedUsers ro'yxatiga qo'shish
			const updatedJoinedUsers = [...joinedUsers, username]
			localStorage.setItem('joinedUsers', JSON.stringify(updatedJoinedUsers))

			closeModal()
		})
	}

	// Enter key support
	usernameInput.addEventListener('keypress', (e) => {
		if (e.key === 'Enter') {
			avatarInput.click()
		}
	})
} )

let currentAlertTimeout = null
let usersList = []
let currentUser = null // Joriy foydalanuvchi ma'lumotlari
let userMarkers = new Map() // Username va marker map
let serverConnection = null // Server connection

function updateOnlineCount() {
	const onlineCountEl = document.getElementById("onlineCount")
	const userElements = document.querySelectorAll('#usersContainer .user-item')
	onlineCountEl.textContent = userElements.length
}

function removeUserFromSidebar(username) {
	const usersContainer = document.getElementById("usersContainer")
	const userElement = usersContainer.querySelector(`[data-username="${username}"]`)
	
	if (userElement) {
		userElement.remove()
		// usersList arraydan ham olib tashlash
		usersList = usersList.filter(user => user.properties.username !== username)
		updateOnlineCount()
	}
}

function addUserToSidebar( geoJSONFeature, isCurrentUser = false ) {
	const usersContainer = document.getElementById( "usersContainer" )
	
	// Duplicate check va DOM da ham mavjudligini tekshirish
	const existingUser = usersList.find( user => user.properties.username === geoJSONFeature.properties.username )
	const existingDOMElement = usersContainer.querySelector(`[data-username="${geoJSONFeature.properties.username}"]`)
	
	if ( existingUser || existingDOMElement ) return
	
	usersList.push( geoJSONFeature )
	
	const userItem = document.createElement( "div" )
	userItem.className = isCurrentUser ? "user-item current-user" : "user-item"
	userItem.style.cursor = "pointer"
	userItem.setAttribute("data-username", geoJSONFeature.properties.username)
	
	const avatar = document.createElement( "div" )
	avatar.className = "user-avatar"
	avatar.style.backgroundImage = `url(${geoJSONFeature.properties.avatar})`
	
	const userName = document.createElement( "div" )
	userName.className = "user-name"
	userName.textContent = geoJSONFeature.properties.username
	
	// Current user uchun "Siz" yozuvi qo'shish
	if ( isCurrentUser ) {
		const youLabel = document.createElement( "span" )
		youLabel.className = "you-label"
		youLabel.textContent = " (Siz)"
		userName.appendChild( youLabel )
	}
	
	// Click handler qo'shish
	userItem.onclick = () => {
		showUserInfoModal( geoJSONFeature )
	}
	
	// Hover effect qo'shish
	userItem.addEventListener('mouseenter', () => {
		userItem.style.transform = 'scale(1.02)'
		userItem.style.transition = 'all 0.2s ease'
	})
	
	userItem.addEventListener('mouseleave', () => {
		userItem.style.transform = 'scale(1)'
	})
	
	userItem.appendChild( avatar )
	userItem.appendChild( userName )
	
	if ( isCurrentUser ) {
		// Current user ni eng yuqoriga qo'yish
		usersContainer.insertBefore( userItem, usersContainer.firstChild )
	} else {
		// Boshqa userlarni current user dan keyin qo'yish
		const currentUserElement = usersContainer.querySelector('.current-user')
		if ( currentUserElement ) {
			usersContainer.insertBefore( userItem, currentUserElement.nextSibling )
		} else {
			usersContainer.insertBefore( userItem, usersContainer.firstChild )
		}
	}
	
	// Online count ni yangilash
	updateOnlineCount()
}

function showUserJoinAlert( username ) {
	const existingAlert = document.querySelector( ".user-join-alert" )

	if ( existingAlert ) {
		document.body.removeChild( existingAlert )
	}
	
	if ( currentAlertTimeout ) {
		clearTimeout( currentAlertTimeout )
	}
	
	const alertDiv = document.createElement( "div" )
	alertDiv.className = "user-join-alert"
	alertDiv.textContent = `${username} qo'shildi`
	
	document.body.appendChild( alertDiv )
	
	setTimeout( () => {
		alertDiv.classList.add( "show" )
	}, 100 )
	
	currentAlertTimeout = setTimeout( () => {
		alertDiv.classList.remove( "show" )
		
		setTimeout( () => {
			if ( document.body.contains( alertDiv ) ) {
				document.body.removeChild( alertDiv )
			}
		}, 400 )
	}, 2000 )
}

function showErrorNotification( message ) {
	const existingError = document.querySelector( ".error-notification" )

	if ( existingError ) {
		document.body.removeChild( existingError )
	}
	
	if ( currentAlertTimeout ) {
		clearTimeout( currentAlertTimeout )
	}
	
	const alertDiv = document.createElement( "div" )
	alertDiv.className = "error-notification"
	alertDiv.innerHTML = `
		<div class="error-notification-header">⚠️ Xatolik</div>
		<div class="error-notification-message">${message}</div>
	`
	
	document.body.appendChild( alertDiv )
	
	setTimeout( () => {
		alertDiv.classList.add( "show" )
	}, 100 )
	
	currentAlertTimeout = setTimeout( () => {
		alertDiv.classList.remove( "show" )
		
		setTimeout( () => {
			if ( document.body.contains( alertDiv ) ) {
				document.body.removeChild( alertDiv )
			}
		}, 400 )
	}, 4000 )
}

function showChatNotification( fromUser, message ) {
	const existingAlert = document.querySelector( ".chat-notification" )

	if ( existingAlert ) {
		document.body.removeChild( existingAlert )
	}
	
	if ( currentAlertTimeout ) {
		clearTimeout( currentAlertTimeout )
	}
	
	const alertDiv = document.createElement( "div" )
	alertDiv.className = "chat-notification"
	alertDiv.style.cursor = "pointer"
	alertDiv.innerHTML = `
		<div class="chat-notification-header">${fromUser}</div>
		<div class="chat-notification-message">${message}</div>
		<div class="chat-notification-progress">
			<div class="chat-notification-progress-bar"></div>
		</div>
	`
	
	// Click to focus functionality
	alertDiv.onclick = () => {
		// Find the user in usersList and focus on them
		const user = usersList.find(user => user.properties.username === fromUser)
		if (user) {
			const coordinates = user.geometry.coordinates
			
			// Focus on the user on map
			map.flyTo({
				center: coordinates,
				zoom: 15,
				duration: 2000,
				essential: true
			})
			
			// Remove notification immediately when clicked
			alertDiv.classList.remove("show")
			setTimeout(() => {
				if (document.body.contains(alertDiv)) {
					document.body.removeChild(alertDiv)
				}
			}, 400)
		}
	}
	
	document.body.appendChild( alertDiv )
	
	setTimeout( () => {
		alertDiv.classList.add( "show" )
	}, 100 )
	
	currentAlertTimeout = setTimeout( () => {
		alertDiv.classList.remove( "show" )
		
		setTimeout( () => {
			if ( document.body.contains( alertDiv ) ) {
				document.body.removeChild( alertDiv )
			}
		}, 400 )
	}, 10000 )
}

function showChatModal( targetUsername ) {
	const chatModal = document.getElementById('chatModal')
	const chatTitle = document.getElementById('chatModalTitle')
	const messageInput = document.getElementById('chatMessageInput')
	const closeBtn = document.getElementById('chatModalClose')
	const cancelBtn = document.getElementById('cancelChatBtn')
	const sendBtn = document.getElementById('sendChatBtn')
	
	// Title ni o'rnatish
	chatTitle.textContent = `${targetUsername} ga habar yuborish`
	
	// Input ni tozalash va focus qilish
	messageInput.value = ''
	
	// Modal ni ochish
	chatModal.style.display = 'block'
	setTimeout(() => messageInput.focus(), 100)
	
	// Close funksiyasi
	const closeChatModal = () => {
		chatModal.style.display = 'none'
		messageInput.value = ''
	}
	
	// Event listenerlar
	closeBtn.onclick = closeChatModal
	cancelBtn.onclick = closeChatModal
	
	// Send tugmasi
	sendBtn.onclick = () => {
		const message = messageInput.value.trim()
		if (!message) {
			messageInput.focus()
			return
		}
		
		// Server ga private message yuborish
		if (currentUser && serverConnection) {
			serverConnection.emit("private_message", {
				targetUsername: targetUsername,
				message: message,
				fromUser: currentUser.username
			})
		}
		
		closeChatModal()
	}
	
	// Enter tugmasi
	messageInput.addEventListener('keypress', (e) => {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault()
			sendBtn.click()
		}
	})
	
	// Tashqariga bosganda yopish
	window.onclick = (event) => {
		if (event.target === chatModal) {
			closeChatModal()
		}
	}
}

function removeUserFromMap(username) {
	const marker = userMarkers.get(username)
	if (marker) {
		marker.remove()
		userMarkers.delete(username)
	}
}

function addNewUser( geoJSONFeature, map ) {

	const el = document.createElement( "div" )
	el.className = "user"
	el.style.backgroundImage = `url(${ geoJSONFeature.properties.avatar })`

	el.onclick = () => {

		showUserInfoModal( geoJSONFeature )
	}

	const marker = new mapboxgl.Marker( el )
	marker.setLngLat( geoJSONFeature.geometry.coordinates )
	marker.addTo( map )
	
	// Markerni map ga saqlash
	userMarkers.set(geoJSONFeature.properties.username, marker)
}

function showUserInfoModal( geoJSONFeature ) {
	const modal = document.getElementById('userInfoModal')
	const avatar = document.getElementById('userInfoAvatar')
	const name = document.getElementById('userInfoName')
	const lng = document.getElementById('userInfoLng')
	const lat = document.getElementById('userInfoLat')
	const focusBtn = document.getElementById('focusUserBtn')
	
	// Ma'lumotlarni to'ldirish
	avatar.src = geoJSONFeature.properties.avatar
	name.textContent = geoJSONFeature.properties.username
	lng.textContent = geoJSONFeature.geometry.coordinates[0].toFixed(6)
	lat.textContent = geoJSONFeature.geometry.coordinates[1].toFixed(6)
	
	// Focus button functionality
	focusBtn.onclick = () => {
		const coordinates = geoJSONFeature.geometry.coordinates
		
		// Xaritaga focus qilish
		map.flyTo({
			center: coordinates,
			zoom: 15,
			duration: 2000,
			essential: true
		})
		
		// Modalni yopish
		modal.style.display = 'none'
	}
	
	// Chat button functionality
	const chatBtn = document.getElementById('chatUserBtn')
	chatBtn.onclick = () => {
		const username = geoJSONFeature.properties.username
		
		// User info modalni yopish
		modal.style.display = 'none'
		
		// Chat modalni ochish
		showChatModal(username)
	}
	
	// Modalni ko'rsatish
	modal.style.display = 'block'
	
	// Modal yopish funksiyalari
	const closeBtn = document.getElementById('userInfoClose')
	const closeButton = document.getElementById('closeUserInfoBtn')
	
	const closeModal = () => {
		modal.style.display = 'none'
	}
	
	closeBtn.onclick = closeModal
	closeButton.onclick = closeModal
	
	// Tashqariga bosganda yopish
	window.onclick = (event) => {
		if (event.target === modal) {
			closeModal()
		}
	}
}

function setupWelcomeModal( server ) {
	const welcomeModal = document.getElementById('welcomeModal')
	const userCountEl = document.getElementById('userCount')
	const welcomeClose = document.getElementById('welcomeClose')
	const welcomeLaterBtn = document.getElementById('welcomeLaterBtn')
	const welcomeJoinBtn = document.getElementById('welcomeJoinBtn')
	const joinButton = document.querySelector('.joinButton')
	
	// User count ni yangilash
	function updateUserCount(count) {
		let displayCount = 0
		if (count !== undefined) {
			displayCount = count
		} else {
			// Actual DOM elementlar sonini hisoblash
			const userElements = document.querySelectorAll('#usersContainer .user-item')
			displayCount = userElements.length
		}
		
		userCountEl.textContent = displayCount
		
		// Animatsiya qo'shish
		userCountEl.style.transform = 'scale(1.2)'
		userCountEl.style.transition = 'transform 0.2s ease'
		setTimeout(() => {
			userCountEl.style.transform = 'scale(1)'
		}, 200)
	}
	
	// Boshlang'ich count (0)
	updateUserCount(0)
	
	// Server dan existing users kelganda
	server.on('existing_users', (geoJSON) => {
		if ( geoJSON.type === "FeatureCollection" ) {
			for ( const geoJSONFeature of geoJSON.features ) {
				addNewUser( geoJSONFeature, map )
				addUserToSidebar( geoJSONFeature, false )
			}

			if ( geoJSON.features.length > 0 ) {
				const bbox = turf.bbox( geoJSON )
				map.fitBounds( bbox, {
					padding: 200,
					duration: 1_000,
					essential: true,
				} )
			}
			
			updateUserCount(geoJSON.features.length)
			updateOnlineCount()
		}
	})

	// Server dan yangi user kelganda
	server.on('new_user', (geoJSON) => {
		if ( geoJSON.type === "Feature" ) {
			addNewUser( geoJSON, map )
			
			const isCurrentUser = currentUser && geoJSON.properties.username === currentUser.username
			addUserToSidebar( geoJSON, isCurrentUser )
			showUserJoinAlert( geoJSON.properties.username )
			
			updateUserCount()
			updateOnlineCount()
		}
		else if ( geoJSON.type === "FeatureCollection" ) {
			for ( const geoJSONFeature of geoJSON.features ) {
				const isCurrentUser = currentUser && geoJSONFeature.properties.username === currentUser.username
				addNewUser( geoJSONFeature, map )
				addUserToSidebar( geoJSONFeature, isCurrentUser )
			}

			if ( geoJSON.features.length > 0 ) {
				const bbox = turf.bbox( geoJSON )
				map.fitBounds( bbox, {
					padding: 200,
					duration: 1_000,
					essential: true,
				} )
			}
			
			updateUserCount(geoJSON.features.length)
			updateOnlineCount()
		}
	})
	
	// User olib tashlash eventi
	server.on('user_removed', (removedUser) => {
		const username = removedUser.properties.username
		removeUserFromMap(username)
		removeUserFromSidebar(username)
	})
	
	// Private message qabul qilish
	server.on('private_message_received', ({ fromUser, message, targetUsername }) => {
		// Faqat target user ga ko'rsatish
		if (currentUser && currentUser.username === targetUsername) {
			showChatNotification(fromUser, message)
		}
	})
	
	// Modal yopish funksiyalari
	const closeWelcomeModal = () => {
		welcomeModal.style.display = 'none'
	}
	
	welcomeClose.onclick = closeWelcomeModal
	welcomeLaterBtn.onclick = closeWelcomeModal
	
	// Please Join tugmasi
	welcomeJoinBtn.onclick = () => {
		closeWelcomeModal()
		// Join modal ochish
		joinButton.click()
	}
	
	// Tashqariga bosganda yopish
	welcomeModal.onclick = (event) => {
		if (event.target === welcomeModal) {
			closeWelcomeModal()
		}
	}
}

// Enhanced Theme Management
function initializeTheme() {
	const themeToggle = document.getElementById('themeToggle')
	const savedTheme = localStorage.getItem('theme') || getSystemTheme()
	
	// Initialize theme
	setTheme(savedTheme)
	
	// Add click handler with animation
	themeToggle.addEventListener('click', (e) => {
		e.preventDefault()
		toggleTheme()
	})
	
	// Listen for system theme changes
	if (window.matchMedia) {
		window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
			if (!localStorage.getItem('theme')) {
				setTheme(e.matches ? 'dark' : 'light')
			}
		})
	}
}

function getSystemTheme() {
	if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
		return 'dark'
	}
	return 'light'
}

function setTheme(theme) {
	document.documentElement.setAttribute('data-theme', theme)
	updateThemeButton(theme)
	
	// Add theme transition class temporarily
	document.documentElement.classList.add('theme-transitioning')
	setTimeout(() => {
		document.documentElement.classList.remove('theme-transitioning')
	}, 300)
}

function toggleTheme() {
	const currentTheme = document.documentElement.getAttribute('data-theme')
	const newTheme = currentTheme === 'dark' ? 'light' : 'dark'
	
	// Add button animation
	const themeToggle = document.getElementById('themeToggle')
	themeToggle.style.transform = 'scale(0.95)'
	themeToggle.style.transition = 'transform 0.1s ease'
	
	setTimeout(() => {
		setTheme(newTheme)
		localStorage.setItem('theme', newTheme)
		
		themeToggle.style.transform = 'scale(1)'
		themeToggle.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
	}, 100)
}

function updateThemeButton(theme) {
	const themeToggle = document.getElementById('themeToggle')
	if (theme === 'dark') {
		themeToggle.innerHTML = `
			<span class="theme-icon">☀️</span>
			<span class="theme-text">Light Mode</span>
		`
	} else {
		themeToggle.innerHTML = `
			<span class="theme-icon">🌙</span>
			<span class="theme-text">Dark Mode</span>
		`
	}
}

// Search Modal Setup
function setupSearchModal() {
	const searchBtn = document.getElementById('searchBtn')
	const searchModal = document.getElementById('searchModal')
	const searchInput = document.getElementById('searchInput')
	const searchResults = document.getElementById('searchResults')
	const closeBtn = document.getElementById('searchModalClose')
	
	// Open search modal
	searchBtn.onclick = () => {
		searchModal.style.display = 'block'
		setTimeout(() => searchInput.focus(), 100)
		displayAllUsers()
	}
	
	// Close modal functions
	const closeModal = () => {
		searchModal.style.display = 'none'
		searchInput.value = ''
		searchResults.innerHTML = ''
	}
	
	closeBtn.onclick = closeModal
	
	// Close when clicking outside
	window.addEventListener('click', (event) => {
		if (event.target === searchModal) {
			closeModal()
		}
	})
	
	// Real-time search
	searchInput.addEventListener('input', (e) => {
		const query = e.target.value.toLowerCase().trim()
		
		if (query === '') {
			displayAllUsers()
		} else {
			filterUsers(query)
		}
	})
	
	// Display all users
	function displayAllUsers() {
		searchResults.innerHTML = ''
		
		if (usersList.length === 0) {
			searchResults.innerHTML = '<div class="no-results">Hech qanday foydalanuvchi topilmadi</div>'
			return
		}
		
		usersList.forEach(user => {
			createSearchResultItem(user)
		})
	}
	
	// Filter users by username
	function filterUsers(query) {
		searchResults.innerHTML = ''
		
		const filteredUsers = usersList.filter(user => 
			user.properties.username.toLowerCase().includes(query)
		)
		
		if (filteredUsers.length === 0) {
			searchResults.innerHTML = `<div class="no-results">"${query}" bo'yicha hech narsa topilmadi</div>`
			return
		}
		
		filteredUsers.forEach(user => {
			createSearchResultItem(user, query)
		})
	}
	
	// Create search result item
	function createSearchResultItem(user, query = '') {
		const resultItem = document.createElement('div')
		resultItem.className = 'search-result-item'
		
		let username = user.properties.username
		
		// Highlight search query
		if (query) {
			const regex = new RegExp(`(${query})`, 'gi')
			username = username.replace(regex, '<mark>$1</mark>')
		}
		
		resultItem.innerHTML = `
			<div class="search-result-avatar" style="background-image: url(${user.properties.avatar})"></div>
			<div class="search-result-info">
				<div class="search-result-name">${username}</div>
				<div class="search-result-coords">
					${user.geometry.coordinates[1].toFixed(4)}, ${user.geometry.coordinates[0].toFixed(4)}
				</div>
			</div>
			<button class="search-result-action" data-username="${user.properties.username}" title="Xaritada ko'rsatish">
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none">
					<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" stroke="currentColor" stroke-width="2"/>
					<circle cx="12" cy="10" r="3" stroke="currentColor" stroke-width="2"/>
				</svg>
			</button>
		`
		
		// Focus on user when avatar clicked
		resultItem.querySelector('.search-result-avatar').onclick = (e) => {
			e.stopPropagation()
			focusOnUser(user)
			closeModal()
		}
		
		// Focus on user when action button clicked
		resultItem.querySelector('.search-result-action').onclick = (e) => {
			e.stopPropagation()
			focusOnUser(user)
			closeModal()
		}
		
		// Show user info when main area clicked
		resultItem.onclick = () => {
			showUserInfoModal(user)
			closeModal()
		}
		
		searchResults.appendChild(resultItem)
	}
	
	// Focus on user on map
	function focusOnUser(user) {
		const coordinates = user.geometry.coordinates
		
		map.flyTo({
			center: coordinates,
			zoom: 16,
			duration: 2000,
			essential: true
		})
		
		
		// Show distance info if current user exists
		if (currentUser) {
			setTimeout(() => {
				showDistanceModal(currentUser, user)
			}, 2500)
		}
	}
}

// Distance Modal Functions
function showDistanceModal(fromUser, toUser) {
	const distanceModal = document.getElementById('distanceModal')
	const closeBtn = document.getElementById('distanceModalClose')
	
	// Calculate distance using Turf.js
	const from = turf.point(fromUser.coordinates)
	const to = turf.point(toUser.geometry.coordinates)
	const distance = turf.distance(from, to, { units: 'kilometers' })
	
	// Calculate time estimates
	const walkingSpeed = 5 // km/h
	const drivingSpeed = 50 // km/h (average city speed)
	
	const walkingTime = Math.round((distance / walkingSpeed) * 60) // minutes
	const drivingTime = Math.round((distance / drivingSpeed) * 60) // minutes
	
	// Format distance
	let formattedDistance
	if (distance < 1) {
		formattedDistance = `${Math.round(distance * 1000)} m`
	} else {
		formattedDistance = `${distance.toFixed(1)} km`
	}
	
	// Format time
	function formatTime(minutes) {
		if (minutes < 60) {
			return `${minutes} daq`
		} else {
			const hours = Math.floor(minutes / 60)
			const mins = minutes % 60
			return mins > 0 ? `${hours}s ${mins}daq` : `${hours} soat`
		}
	}
	
	// Update modal content
	document.getElementById('currentUserAvatar').style.backgroundImage = `url(${fromUser.avatar})`
	document.getElementById('currentUserName').textContent = fromUser.username
	document.getElementById('currentUserCoords').textContent = 
		`${fromUser.coordinates[1].toFixed(4)}, ${fromUser.coordinates[0].toFixed(4)}`
	
	document.getElementById('targetUserAvatar').style.backgroundImage = `url(${toUser.properties.avatar})`
	document.getElementById('targetUserName').textContent = toUser.properties.username
	document.getElementById('targetUserCoords').textContent = 
		`${toUser.geometry.coordinates[1].toFixed(4)}, ${toUser.geometry.coordinates[0].toFixed(4)}`
	
	document.getElementById('distanceValue').textContent = formattedDistance
	document.getElementById('walkingTime').textContent = formatTime(walkingTime)
	document.getElementById('drivingTime').textContent = formatTime(drivingTime)
	
	// Show modal
	distanceModal.style.display = 'block'
	
	// Close handlers
	const closeModal = () => {
		distanceModal.style.display = 'none'
	}
	
	closeBtn.onclick = closeModal
	
	// Close when clicking outside
	window.addEventListener('click', (event) => {
		if (event.target === distanceModal) {
			closeModal()
		}
	})
	
	// Auto close after 10 seconds
	setTimeout(() => {
		if (distanceModal.style.display === 'block') {
			closeModal()
		}
	}, 10000)
}
